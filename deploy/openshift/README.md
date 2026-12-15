# OpenShift / Red Hat hardening bundle

Target: Red Hat OpenShift 4.16+ with the restricted-v2 SCC, UBI 9 Node.js 22,
Red Hat build of Keycloak, OpenShift Service Mesh, External Secrets Operator,
Valkey, OpenShift Monitoring, Quay, RHACS and Kyverno.

This bundle is **verified as manifests** (`kubectl kustomize` succeeds for both
overlays) but has **not been applied to a live cluster**. Do not describe it as
deployed, certified or FIPS-validated.

## 1. Build and sign the image

```bash
podman build -f Dockerfile.ubi -t quay.io/rivicq/rivicq-protocol:0.2.0-pilot.1 .
podman push quay.io/rivicq/rivicq-protocol:0.2.0-pilot.1
cosign sign --yes quay.io/rivicq/rivicq-protocol@sha256:<digest>
syft quay.io/rivicq/rivicq-protocol:0.2.0-pilot.1 -o spdx-json > rivicq-protocol.spdx.json
```

Pin the digest in the production overlay after signing:

```bash
cd deploy/openshift/overlays/production
kustomize edit set image quay.io/rivicq/rivicq-protocol=quay.io/rivicq/rivicq-protocol@sha256:<digest>
```

## 2. Create secrets

Never commit real secret values. Use Vault + External Secrets Operator, or:

```bash
oc create secret generic rivicq-app-secrets -n rivicq-protocol \
  --from-literal=RIVICQ_TRUSTED_ISSUER_KEYS='0x02...' \
  --from-literal=RIVICQ_API_KEYS="$(openssl rand -base64 48)" \
  --from-literal=RIVICQ_REDIS_URL='redis://:PASSWORD@valkey:6379/0' \
  --from-literal=RIVICQ_TON_API_KEY='' \
  --from-literal=RIVICQ_EIDAS_API_KEY=''
```

The deployment references this secret without `optional`, so a missing secret is
a fail-closed startup failure rather than a silent unauthenticated deployment.

For Vault, replace the placeholder Vault address/role in
`optional/external-secrets.yaml`, create the Kubernetes auth role, then apply it.

## 3. Shared rate limiting

```bash
oc apply -f deploy/openshift/optional/valkey-secret.example.yaml   # replace password first
oc apply -f deploy/openshift/optional/valkey.yaml
```

The bundled Valkey is a single-node reference for rate-limit state only. For
production HA, use the Red Hat build of Valkey/Redis operator or a managed
service and update `RIVICQ_REDIS_URL`. If Redis is unavailable, the app falls
back to per-pod memory limits and logs `rate_limit_redis_unavailable`.

## 4. Keycloak / Red Hat SSO

Import `optional/keycloak-realm.json` into the Red Hat build of Keycloak, then
rotate the placeholder client secret:

```bash
kcadm.sh create realms -f deploy/openshift/optional/keycloak-realm.json
kcadm.sh set-password -r rivicq --username service-account-rivicq-protocol-cli \
  --new-password "$(openssl rand -base64 36)"
```

Update `RIVICQ_OIDC_ISSUER` and `RIVICQ_OIDC_AUDIENCE` in the ConfigMap. The app
validates bearer JWTs against the realm JWKS, issuer and audience, and requires
the `rivicq:verify` scope by default. Obtain a token:

```bash
TOKEN=$(curl -sS -X POST \
  -d grant_type=client_credentials \
  -d client_id=rivicq-protocol-cli \
  -d client_secret="$CLIENT_SECRET" \
  -d scope='rivicq:verify' \
  https://keycloak.example.com/realms/rivicq/protocol/openid-connect/token | jq -r .access_token)
curl -sS -H "Authorization: Bearer $TOKEN" \
  'https://protocol.rivicq.com/api/v1/web3/ton/account?address=...'
```

API keys remain available as a fallback and are compared as SHA-256 digests in
constant time. Set `RIVICQ_REQUIRE_AUTH_FOR_EXTERNAL=false` only for a public
demo; production keeps it `true`.

## 5. Deploy

```bash
oc apply -k deploy/openshift/overlays/production
oc rollout status deployment/rivicq-protocol -n rivicq-protocol
```

The Route uses edge TLS with HTTP-to-HTTPS redirect. HSTS, CSP, COOP/CORP,
frame denial and permissions policy are set by the application. A custom domain
requires DNS for `protocol.rivicq.com` pointing at the OpenShift router.

Optional service-mesh mTLS (apply after the OSSM operator and sidecar injection):

```bash
oc apply -f deploy/openshift/optional/peer-authentication.yaml
```

ServiceMonitor (requires the monitoring stack):

```bash
oc apply -f deploy/openshift/optional/servicemonitor.yaml
```

Kyverno (start in Audit mode, inspect PolicyReports, then enforce):

```bash
oc apply -f deploy/policy/kyverno.yaml
```

## 6. Verify

```bash
curl -sSI https://protocol.rivicq.com/ | grep -Ei 'content-security|strict-transport|frame|permissions'
curl -sS https://protocol.rivicq.com/api/v1/standards | jq '.security'
curl -sS -o /dev/null -w '%{http_code}\n' \
  'https://protocol.rivicq.com/api/v1/web3/ton/account?address=EQCD...'
oc get pods,networkpolicy,pdb,hpa,route -n rivicq-protocol
oc describe pod -n rivicq-protocol | grep -i seccomp
oc auth can-i --list -n rivicq-protocol
```

Expected: unauthenticated external-service calls return `401 AUTH_REQUIRED`;
the same call with a valid Keycloak token or API key returns `200`; headers show
the CSP/HSTS values; pods show `seccompProfile: RuntimeDefault`, no added
capabilities and a read-only root filesystem.

## 7. Red Hat and open-source services used

| Layer | Component | Use |
| --- | --- | --- |
| OS base | Red Hat UBI 9 Node.js 22 | Container runtime |
| Platform | Red Hat OpenShift, restricted-v2 SCC | Scheduling, TLS Route, policy |
| Registry | Red Hat Quay | Signed image storage |
| Identity | Red Hat build of Keycloak | OIDC issuer, audience and scope |
| Secrets | HashiCorp Vault + External Secrets Operator | Issuer keys, API keys, Redis password |
| Mesh | Red Hat OpenShift Service Mesh | STRICT mTLS |
| Rate limit | Valkey | Shared token buckets |
| Monitoring | OpenShift Monitoring / Prometheus | Health scraping, alerts |
| Supply chain | cosign, Sigstore/Rekor, Syft, Trivy, SLSA provenance, Kyverno | Signing, SBOM, scanning, admission |
| Runtime security | RHACS / OpenShift Compliance Operator | Runtime detection and CIS/PCI profiles |
| Delivery | OpenShift Pipelines/Tekton, GitOps/Argo CD | Build and reconciliation |

## 8. Honest limits

- No live OpenShift, Keycloak, Vault, OSSM, Kyverno or Quay deployment has been
  performed or verified from this repository.
- The app is not FIPS 140 validated. UBI and OpenShift can run in FIPS mode, but
  the protocol's secp256k1 paths are not FIPS-approved; BSI TR-02102 mapping
  already marks secp256k1 as a warning.
- eIDAS remains an external QTSP proxy; this bundle does not make RivicQ a
  qualified trust service provider.
- TON/Notcoin remains read-only observation, not ownership proof or custody.
- NetworkPolicy assumes the OpenShift ingress namespace label
  `network.openshift.io/policy-group: ingress`; adjust if your cluster differs.
- The HTTPS egress policy excludes the private ranges. If Keycloak, Vault or the
  QTSP runs inside the cluster/private network, add an explicit allow rule for
  that namespace/service.
- Generic Kubernetes (not OpenShift) may require `fsGroup`/ownership tuning for
  the writable `.next/cache` and `/tmp` emptyDir volumes.

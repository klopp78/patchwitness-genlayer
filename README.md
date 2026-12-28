# PatchWitness Desk
Complete small-file evidence, GenLayer condition assessment and named-reviewer seals.

## Scope
Reviewers need more than a mutable PR link or a commit label after a squash or rebase.
PatchWitness stores the full before and after text, a deterministic display diff, exact
commit-pinned GitHub references, criteria, identities and SHA-256 commitments on Studionet.
It is an evidence registry. It **does not** control GitHub merges, execute patches,
prove correctness, authenticate a human reviewer's independence, or certify a PR's ancestry.

## Workflow
1. Open https://klopp78.github.io/patchwitness-genlayer/ and select OKX or a browser wallet.
   Reads do not require a wallet. Writes require Studionet, chain 61999 and test GEN.
2. Connect as author; select New. Choose a channel and a distinct named reviewer address.
   Provide both complete UTF-8 files (12 to 8,000 bytes; <=160 lines), exact raw GitHub URLs
   with 40-character commit IDs, one to four conditions and exact after-file anchors.
3. Propose. The current head is captured as parent; a competing revision makes this
   stale proposal fail rather than reviewing the wrong version.
4. The named reviewer connects and assesses before the deadline. Validators independently
   fetch both full sources and recompute every exported snapshot field and condition result.
5. Only all-met assessments can be sealed, by that named reviewer, before the deadline.
   A new author revision immediately supersedes the effective head; old evidence stays readable.
   An author may withdraw at any time. Expired or inconclusive reviews can be replaced.
6. Export the immutable record as JSON, inspect pinned source links or browse older pages.

The fixed deadline limits assessment and sealing, **not** historical sealed-record retention.
A sealed review remains effective until superseded or withdrawn. There are no deposits,
payments or assets locked in this contract.

## Trust and evidence boundaries
GitHub HTTPS raw files are the retrieval authority, not independent sources. Both references
must share a repository. A matching URL/hash proves retrieved text equality, not who wrote it,
whether a commit was merged, or whether the code runs correctly. References may name
different files at the same commit (the public fixture does). Full text is preserved even if
GitHub later disappears. AI interpretation and consensus can be mistaken; this is not formal
verification. Anchors are evidence pointers, not automatic pass markers. Missing, malformed,
changed, oversized or inaccessible evidence fails closed. Prompt injection is described as
untrusted input; this does not guarantee every model will resist every injected statement.
The display diff is supplementary; exact full UTF-8 text and SHA-256 are authoritative.

## Reproduce
```sh
pip install -r requirements-test.txt
GENVM_VERSION=v0.6.0-rc19 pytest tests -q
genvm-lint lint contracts/patch_witness.py
npm ci --ignore-scripts
npm test
npm run build
npm run verify
```
Official Direct Mode tests exercise storage, roles, final-window expiry, supersession,
withdrawal/recovery, input parsing and leader/validator comparison. Direct Mode web/model
responses are mocked; they are not evidence of live consensus. Five browser-core tests
exercise commitments, transaction finality, per-record readback and approval/seal separation.
Public CI runs both suites, the GenVM linter and a reproducible frontend build.

## Live demonstration
Deployment and finalized transactions are recorded in deployment.json and demo.json after
verification. The included small Python before/after files are controlled fixtures, not an
external customer's PR. Author and reviewer are two operator-controlled accounts, not
organic adoption or independent human reviewers. No rewards or points are promised.

## Design origin
Motivated by GenLayer builders' discussion about patch evidence surviving squashed or
rewritten history:
https://discord.com/channels/1237055789441487021/1237114454877929482/1586739563311669402
The project reviews file conditions, not third-party MergeCourt merged/not-merged status.

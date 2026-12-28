# Live evidence: PatchWitness Desk
Network: GenLayer Studionet, chain 61999. No mainnet or asset transfers.

- App: https://klopp78.github.io/patchwitness-genlayer/
- Contract: https://explorer-studio.genlayer.com/address/0x2bEBcA87B9DA700F7DccB98Cc526392518cc9b7d
- Version: patchwitness.1
- Source SHA-256 (LF normalized, terminal whitespace trimmed):
  8c79de5e7f52646cb677bab673d032d8faeab993f80d4f9694b7749a0763896c
- Record: 5afda1cb3986fdb622597149ba8e63e33837ae45a9a81a195d7c4050f0cda0a0
- Author: 0xe22d4dc6865bd451411479d3a146eafbd87d156b
- Named reviewer: 0x1ca1256c6b1ac85dfcefef6fe3fa2bae996ec271

Both identities are operator-controlled test accounts. This is a controlled functionality
demonstration, not third-party adoption or independent human review.

## Finalized execution
Every transaction was independently read through genlayer-js: FINALIZED,
lifecycle finalized/accepted, FINISHED_WITH_RETURN, zero userValue.
Function names, arguments and exact signing parties were checked.

1. Deployment:
   https://explorer-studio.genlayer.com/tx/0xe69359ec9180b73a15d90508858d793323b80d7c13865acd54a9fa1db49748e5
2. Author proposal:
   https://explorer-studio.genlayer.com/tx/0x5e5f5d949448f502541c8e042eb0be25d0ead6d80d54f92af19cac73f8c01f33
3. Named-reviewer consensus assessment:
   https://explorer-studio.genlayer.com/tx/0xd747932c54031005f4f2962c925156402b0e4f374c47d863610606ad22e4e510
4. Named-reviewer seal:
   https://explorer-studio.genlayer.com/tx/0x6fb212caf13f8af82455bcd54083d797d8c548074cd181eaabcbbbbd5bd623eb

The demonstration used Studio's Normal (Full Consensus) mode. The public frontend
was checked against the resulting finalized state on desktop and at 390px mobile width.
Frontend wallet writes use the supported GenLayer client with fee estimation,
explicit provider selection, pending-transaction recovery and per-record readback.
This demonstration's writes were submitted in Studio; no claim is made that an
external user has exercised the browser wallet write path.

## Observed evidence
Both raw GitHub source requests returned HTTP 200 and matched the complete
committed UTF-8 files, without truncation. Both criteria were met. The final record
is sealed and is the current effective head of the author's integer-count channel.

- Before SHA-256: 535791085e1f52b16ef18cd85d341c191ca2fed3d3808482364bfc5d6c41b1d1
- After SHA-256: 8629fbd314c5d68797383a24680970247547492db00ede0650292f3de880a36b
- Configuration SHA-256: 5f99906ac18bee5812f765c6bebfa267599cfbe7af12778eab3ff2caaca4a76c
- Display patch SHA-256: 9d8409752764de610725ef31c31630261095da717c7d2c0de10e448541df6b5e

Run `npm run verify` to independently repeat the checks. The two fixture files
are different paths at one immutable commit, not a claimed real customer's PR.

## Tests
42 official GenLayer Direct Mode tests, 5 browser-core tests, GenVM lint,
reproducible Vite build. Live CI:
https://github.com/klopp78/patchwitness-genlayer/actions

Direct Mode mock tests cover roles, replay, exact deadlines, replacement, recovery,
bad source URLs, changed/incomplete/unavailable snapshots, malformed results, and
validator disagreement on each consequential result or source field.
AI resistance to all possible prompt injection is not guaranteed.

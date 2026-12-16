# Breaking

Does this release break the part of the library I use? An Intelligent Contract on GenLayer that answers from the release's own notes.

Dependency bots, agents that keep a codebase current and upgrade policies all face the same question when a new version lands. A major number says something broke somewhere. It does not say whether it is the one function your project calls. Today a person reads the release notes.

## How it works

`check(repo, tag, surface)` is open to anybody. It names a public GitHub repository, a release tag, and the part of the library the asker depends on ("require('chalk') from CommonJS code").

- The notes are never supplied by the asker. The contract reads the release from GitHub's releases endpoint, and every validator reads it again on its own. Drafts are not read.
- Each validator's model rules **BREAKING**, **SAFE** or **UNCLEAR** for that surface. The round agrees only if every validator read the same notes (by sha256) and reached the same verdict.
- A release with empty notes: **UNCLEAR**, no model asked.
- Notes longer than the 16,000 characters a model is shown are never ruled **SAFE**: a break may be described after the cut, so a SAFE answer becomes **UNCLEAR**. A break seen in the part that was read stays **BREAKING**. The record's `complete` says whether the notes were read whole, and validators refuse a SAFE record that is not complete.
- No release with that tag, GitHub unreachable, or an unreadable model answer: nothing is stored.
- Notes and surface are treated as data and cannot close their data blocks.

## Reading it from another contract

| view | returns |
|---|---|
| `safe(id)` | true only for a SAFE ruling |
| `latest_for(repo, tag, surface)` | id of the latest ruling for that question |
| `get_check(id)` | the full record |
| `page(start, count)` | records in order |

## Run

```
python tests/breaking_rules.py
node scripts/deploy.mjs
node scripts/prove.mjs
```

## Deployed

Bradbury: `0x0c7F55679D8f1e1f3F57f886DcB45234AE0838fd`. Real cases and their transactions: `results/proof.json`. One of them is Node.js v18.0.0, whose notes first mention the `v8.writeHeapSnapshot()` break after the cut. The first deployment, `0x444aBfCc86f582c8Ac4847Ee8E7960170c83772a`, could store SAFE from a prefix; its run is kept in `results/previous_deployment/`.

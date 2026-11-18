# Licensed outcome questionnaires

The Oxford Knee Score, Oxford Hip Score and QuickDASH are copyrighted, validated questionnaires.

- The Oxford scores are licensed by Oxford University Innovation.
- QuickDASH is licensed by the Institute for Work & Health.

RF Health Ortho implements their **scoring**, but does not ship their **wording**. Once your clinic holds a licence,
place the official text here, including the official Hindi translation if you use one.

| File | Items | Answer values |
|---|---|---|
| `OKS.json` | 12 | 0–4 per item, 4 = best (as in the official scoring) |
| `OHS.json` | 12 | 0–4 per item, 4 = best |
| `QDASH.json` | 11 | 1–5 per item, 5 = most difficulty |

Format (one object per file):

```json
{
  "id": "OKS",
  "version": "licence reference / year",
  "intro": { "en": "…", "hi": "…" },
  "items": [
    {
      "id": "q1",
      "kind": "choice",
      "text": { "en": "…", "hi": "…" },
      "choices": [{ "value": 4, "label": { "en": "…", "hi": "…" } }]
    }
  ]
}
```

These files are git-ignored, so licensed text never lands in the repository. Restart the server after adding one.
The instrument then appears under *Send questionnaire* on the surgery case and becomes the default for its procedure
(OKS → TKR, OHS → THR). Until then the app uses the built-in **Quick check**.

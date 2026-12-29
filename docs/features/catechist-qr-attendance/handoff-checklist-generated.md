# Checklist follow-up for the generated client paths

Hard Stage 5, Codex profile, `qa-test-engineer`. Review the three output paths in the T05 generated-client refinement. The coordinator and scope author is `56140dce-67ad-4375-90d1-6eef2434a87c`. Record the actual fresh QA chat reference and verdict in `checklist-generated.en.md`.

## Frozen inputs

| File | SHA-256 |
| --- | --- |
| `docs/features/catechist-qr-attendance/plan.en.md` | `C5DFAD29F2ED7BF2F9874D8DE9D14FC310620616E43A0BC73D7B55A067C13496` |
| `docs/features/catechist-qr-attendance/spec.technical.en.md` | `BC4AF0FABC098CCD23142F70BC4052F078317FD1CEFFB5B24437EB67C1974C1E` |
| `docs/features/catechist-qr-attendance/checklist-report.md` | `BF0BCFACD76D3F3AEC4ED7154CEBA1A23E1E7C427DEE527341B4FF3E8E9124A5` |
| `.artifacts/qr-final/tasks-before-generated-refinement.md` | `632CA5D464186A86CA0342C1E6491389E6084F161600DFD0A495F58BA` |
| `docs/features/catechist-qr-attendance/tasks.md` | `D4C1307461F97245F2E8EE651CEFC5CFC5FEEA42418FF9B546F54A8C6B84C555` |
| `docs/features/catechist-qr-attendance/before-state-generated.json` | `33B4C8B6B0E990AC35200E2E6DF915E33B757F5FB64F12F13BEBC6930F1399EF` |
| `src/EYMManagement.Web/openapi/v1.json` | `661DFDA759AD3C8C71BF8FE15182E9304E872FB9C41109F6045349C4D41A9223` |

The actual Orval run emits its public index, the existing schedule body contract and a standalone summary item model. Confirm that the three paths are within the previously approved WP5 contract, that their before-state is recoverable from the pinned revision, that they are reproduced by the generator, and that no protected inputs or criterion/test intent need modification. Use the previous Checklist PASS for the rest of the scope. Review only the new scope delta and write the English follow-up report. Leave source and test locks with the coordinator.

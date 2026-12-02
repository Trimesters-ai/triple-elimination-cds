# Perinatal Triple Elimination Clinical Decision Support

Trimesters AI's perinatal triple elimination clinical decision support tool helps a licensed clinician walk an infant or pregnancy through congenital syphilis, perinatal HIV, and perinatal hepatitis B pathways. It records the open step, shows the citation for that step, and can download a de-identified summary. It does not prescribe, and it does not replace clinical judgment.

## Clinical scope and safety notice

This tool is a decision-support aid for:

- Congenital syphilis
- Perinatal HIV
- Perinatal hepatitis B

A licensed provider remains responsible for the patient. The pathways do not issue an order, choose a product on the clinician's behalf, or replace local protocol, laboratory results, or bedside assessment. Read the on-screen notice before acting on any step.

## Key capabilities

- Deterministic engines for congenital syphilis, perinatal HIV, and perinatal hepatitis B
- Zoomable decision trees that keep earlier steps in view and do not skip ahead of the open step
- A citation drawer for the step that is open
- An offline-first progressive web app, so a session already in the browser can be reopened without a network
- An interface built for WCAG 2.1 AAA, including keyboard access, visible labels, and text alternatives

Contributors and users can report keyboard, screen-reader, or contrast regressions by opening a GitHub issue with the `accessibility` label.

## Quick start

Requirements: Node.js 22 or later, and pnpm (Corepack can enable it).

```bash
corepack enable
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). The home page opens the triple elimination workspace.

```bash
pnpm test --run
pnpm build
pnpm start
```

Set `NEXT_PUBLIC_APP_URL` to the public origin, with no trailing slash, when you want the sitemap to publish absolute addresses. The app runs without that variable.

## Self-hosting

The app does not need a database, an account system, a cookie store, a cloud-vendor account, or an API key. Any host that can run Node.js 22 can serve it. `Dockerfile`, `.dockerignore`, and `next.config.mjs` follow this repository's pnpm lockfile and the `pnpm build` / `pnpm start` commands below.

### Node.js

```bash
pnpm install --frozen-lockfile
pnpm build
pnpm start
```

The production server listens on port 3000 unless `PORT` is set.

### Docker

The included `Dockerfile` builds the app and starts it with `pnpm start`.

```bash
docker build -t trimesters-triple-elimination-cds .
docker run --rm -p 3000:3000 trimesters-triple-elimination-cds
```

To publish a sitemap for that deployment, pass the public origin at build time:

```bash
docker build --build-arg NEXT_PUBLIC_APP_URL=https://example.invalid -t trimesters-triple-elimination-cds .
```

Replace `https://example.invalid` with the origin you control.

## Architecture

Clinical logic lives in three libraries. The screen under `src/app/(main)/dashboard/triple-elimination/` renders their results. It does not recalculate doses or rewrite citations.

| Path | Responsibility |
| --- | --- |
| `src/lib/engines/` | Deterministic pathway engines for perinatal HIV, congenital syphilis, and perinatal hepatitis B |
| `src/lib/citations/` | Citation registry used by those engines |
| `src/lib/exporters/` | HL7 FHIR R4 export of a de-identified session |

Engine modules are split by condition: `src/lib/engines/hiv/`, `src/lib/engines/syphilis/`, and `src/lib/engines/hbv/`.

## Interoperability and de-identified export

**Export FHIR** sits in the persistent clinical decision support header. The header has no dismiss control. Choosing **Export FHIR** calls `exportFhirBundle` in [`src/lib/exporters/fhirR4.ts`](src/lib/exporters/fhirR4.ts) and downloads `triple-elimination-<sessionId>.fhir.json` in the browser. The file is a de-identified HL7 FHIR R4 JSON `Bundle` (`type: collection`). It is not uploaded.

The button passes the local session only. That bundle includes:

- `Patient` at `Patient/newborn`, an anonymous session identifier with no name
- `RelatedPerson` at `RelatedPerson/mother`
- `Observation` for infant body weight when a weight is stored ([LOINC](http://loinc.org) `29463-7`)
- `CarePlan`
- `GuidanceResponse`

The same module emits `MedicationRequest` ([RxNorm](https://www.nlm.nih.gov/research/umls/rxnorm)) and `ImmunizationRecommendation` when a calculated HIV, syphilis, birth-dose, or maternal plan is supplied. Those branches are covered by [`src/lib/exporters/fhirR4.test.ts`](src/lib/exporters/fhirR4.test.ts). The on-screen button does not pass those plans. The bundle is a decision-support record, not a prescription.

## Privacy and local data custody

1. **No server-side patient information or accounts.** The server renders the app. It does not create user accounts and it does not receive a clinical session.
2. **Local processing.** Pathway selection, infant weight, and citations are handled in the browser.
3. **Purpose limitation.** Stored data is the current decision-support session: weight, open pathway, and selected steps. It is not a medical record and it is not used for any other purpose.
4. **Browser-only storage, with no cookies.** The session is kept in IndexedDB, with a localStorage backup only if IndexedDB is unavailable. Display preferences (light, dark, or system) are kept in localStorage. The app does not set HTTP cookies.
5. **One-click Wipe Local Vault.** The button deletes the local session and clears display preferences saved in this browser, including any leftover preference cookies from an older visit.
6. **De-identified export.** The FHIR download contains the anonymous session, not a named patient. The file is created in the browser and is not uploaded.
7. **Privacy laws.** Browser-only processing is how this tool adheres to the HIPAA Privacy and Security Rules, GDPR data-minimization principles, and local privacy laws. The server does not receive, store, or transmit patient information.
8. **No public user content.** The software does not collect, host, store, or distribute user-generated public content. There is no public profile, comment, upload, or social feed.

## Standards and clinical safety

Standards in use:

- HL7 FHIR R4 for the de-identified bundle
- LOINC and RxNorm in that bundle
- W3C WCAG 2.1 AAA for the interface
- JSON, encoded as UTF-8, for the downloaded bundle and the local session record

Clinical safety guardrails:

- A persistent, non-dismissible clinical decision support disclaimer
- Deterministic dosing with `decimal.js`
- Locked tree progression that does not skip ahead of the open step
- Maternal and newborn pathways kept as separate subjects
- Hard warnings for route and formulation, including intravenous-only aqueous penicillin and the warning against an adult hepatitis B formulation or a combination vaccine before the cited age

Changes follow test-driven development with Vitest, code review, a component-based interface, and change management via Git. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Global alignment and governance

The pathways support United Nations Sustainable Development Goal Target 3.2 (end preventable deaths of newborns and children under 5) and Target 3.3 (end the epidemic of AIDS and combat viral hepatitis, water-borne diseases, and other communicable diseases). This tool supports Target 3.3 through elimination of mother-to-child transmission of HIV, syphilis, and hepatitis B.

Trimesters AI maintains this tool. See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), [CONTRIBUTING.md](CONTRIBUTING.md), and [SECURITY.md](SECURITY.md).

## License

Copyright 2026 Trimesters AI.

This project is licensed under the Apache License, Version 2.0. See [LICENSE](LICENSE). `package.json` declares `"license": "Apache-2.0"`.

Dependencies in `package.json` are permissive open-source packages. The app does not include a proprietary SDK, an analytics tracker, or a required cloud API key. `NEXT_PUBLIC_APP_URL` is optional and is used only for absolute sitemap addresses. Run `pnpm licenses list` to inspect the installed tree.

Interface layout primitives retained from an upstream dashboard keep their MIT notice. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

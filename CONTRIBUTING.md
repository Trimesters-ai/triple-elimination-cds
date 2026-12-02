# Contributing to trimesters-triple-elimination-cds

Trimesters AI maintains this clinical decision support tool. Contributions are welcome. Read [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) before participating.

## Local setup

Requirements: Node.js 22 or later, and pnpm (Corepack can enable it).

```bash
corepack enable
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

```bash
pnpm test --run
```

`pnpm build` produces the production build used by `pnpm start` and by the `Dockerfile`.

## Deterministic engine boundary

Clinical calculations live in [`src/lib/engines/`](src/lib/engines/). Those modules are deterministic TypeScript. Pathway machines use XState. Dosing uses `decimal.js`. There is no generative model in the clinical path.

A change under `src/lib/engines/` must include or update a Vitest test that locks the behavior. Do not move dose math, tree transitions, or citation selection into React components.

[`src/lib/citations/`](src/lib/citations/) and [`src/lib/exporters/`](src/lib/exporters/) follow the same rule: a behavior change needs a Vitest test. The screen under `src/app/(main)/dashboard/triple-elimination/` renders engine results. It does not recalculate doses or rewrite citations.

## Clinical guideline citations

Every clinical step needs a citation in [`src/lib/citations/`](src/lib/citations/). Cite the applicable published guideline from the CDC, the AAP, HHS (including NIH ClinicalInfo), ACIP, or WHO. The registry currently records CDC, ACOG, WHO, and NIH ClinicalInfo sources. The hepatitis B birth-dose schedule cites the CDC page that carries the ACIP infant schedule. Add a registry entry, with a public `https://` URL, when a step depends on a source that is not already listed. Do not invent a citation.

## Accessibility

Contributors and users can report keyboard, screen-reader, or contrast regressions by opening a GitHub issue with the `accessibility` label.

## Pull request review

1. Branch from `main` and keep the change focused.
2. Run `pnpm test --run` and `pnpm build`.
3. When the change touches an engine, a citation, or an export, name the clinical source in the pull request.
4. Open a pull request. A maintainer reviews the diff before it merges. Git records the change history.
5. Report security or clinical-logic bugs through GitHub Security Advisories / Private Vulnerability Reporting, not in a public issue. See [SECURITY.md](SECURITY.md).

## Best practices

- Test-driven development with Vitest for engine and exporter behavior
- Code review on every pull request
- Component-based UI under `src/app/` and `src/components/`
- Change management via Git

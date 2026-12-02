# CI split into jobs that run side by side, with coverage reported to Codecov

CI (`.github/workflows/ci.yml`) took 7 to 10 minutes on every pull request. It had two jobs. The first ran `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm website:build` one after another, once on each operating system. The second was the Commit graph benchmark. On Windows the first job took over 7 minutes: about 3 minutes for the Rust tests, which `cargo test` runs one binary after another, and 100 s for Vitest. The benchmark took 5½ minutes, and 3½ of those were its scrolls, which it only reports (`bench/README.md`). The aim is a run under 5 minutes, without dropping a check or an operating system. Nothing measured how much of the code the tests reach either.

## Jobs that run side by side

The run takes as long as its slowest job, so each job holds only what it must:

- **`rust`**, on Ubuntu, Windows and macOS: `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings`, and the Rust tests under cargo-nextest. nextest runs every test binary at once and each test in its own process. It has no Node: a debug build of `desktop/` reads the UI from `devUrl`, not `app/dist`.
- **`ui`**, on the same three: `oxlint --deny-warnings`, `pnpm typecheck`, Vitest in `app/`, `bench/` and `website/`, and `pnpm website:build`. It builds no Rust. It does install Rust and cache the crate registry, because the Credits read `cargo metadata`.
- **`graph-benchmark`**, in two halves on Ubuntu: the short scrolls (`wheel,fling,scrollbar`) in one, and both passes over the whole history in the other. The two passes stay together because memory is judged by the second against the first. Each half builds the release, makes the warm-up launch and the three measured launches, and holds the first screen and layout with `--check` as a whole run does. Both halves share one Rust cache, and each uploads its own results.
- **`passed`** ("CI passed") needs all of these, and fails unless each succeeded. A ruleset that requires a check can name this one, so a job renamed or added later doesn't change what it requires.

Together these still run every check CLAUDE.md asks for, on all three operating systems. `pnpm lint`, `pnpm typecheck` and `pnpm test` stay as they were for a contributor's own machine. The UI job lists the root `test` script's packages one by one, so a package added to that script goes in `ci.yml` too.

nextest runs no doctests. The workspace has none. The first one added needs a `cargo test --workspace --doc` step in the `rust` job.

## Coverage, reported to Codecov

On Ubuntu, the Rust tests run under cargo-llvm-cov and the UI's under Vitest's v8 coverage (`app/vite.config.ts`, the UI's own `src/`). Each job uploads its LCOV file to Codecov, flagged `rust` or `ui`. Codecov is free for a public repository and keeps each commit's figure. The README shows the figure for `main`, and Codecov comments on each pull request. `.github/codecov.yml` makes its checks informational, so coverage never fails a run: the tests are what must pass. Each flag is carried forward, so a run that sends only one keeps the other's figure.

Coverage is a measure of CI's own runs, not of how Lanewise is used. The app sends nothing anywhere (PRD §11), and the upload goes with `disable_telem`, so it carries nothing about the uploader either.

The upload needs `CODECOV_TOKEN` on the upstream repository. A fork's pull request has no secrets, and Codecov takes a public repository's upload without a token then. `release.yml` passes the called workflow that one secret, by name, and never `secrets: inherit`, which would hand it the Update key's too (ADR 0053). Coverage is never a reason to fail a run, so a missing token or an unreachable Codecov fails no check (`fail_ci_if_error: false`).

## Considered options

- **Sharding Vitest across jobs.** Left out for now: the UI job's 100 s of Vitest on Windows already fits. `--shard` is the next step if it doesn't.
- **Running the benchmark only on `main`.** Left out: it holds a target (PRD §11) on every change, which is the point of it.
- **Coverage in the job summary, or a figure the website publishes, with no third party.** Left out: either is more for this repository to keep. Neither comments on a pull request or shows the history that Codecov gives for nothing.

## Checks by hand

1. The owner adds the repository on [codecov.io](https://codecov.io/gh/adrianeyre/lanewise) and puts its upload token in the repository's `CODECOV_TOKEN` secret. Until then the coverage on the README says "unknown", and the uploads warn without failing.
2. A run's slowest job is under 5 minutes once its caches are warm. The first run on a branch, and the first after `Cargo.lock` or `pnpm-lock.yaml` changes, builds without them and takes longer.

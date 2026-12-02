## Summary
<!-- Concise explanation of the change, root cause (for fixes), and scope. -->

## Linked Issue
<!-- e.g., Closes #12 -->

## Verification Evidence
- [ ] Backend checks executed (`typecheck`, `lint`, `build:all`, `test`)
- [ ] Frontend checks executed (`typecheck`, `lint`, `build`, `test`)
- [ ] Mobile checks executed (`dart format`, `flutter analyze`, `flutter test`) where applicable
- [ ] Security & workflow checks clean (`npm audit --omit=dev`, `actionlint`, Gitleaks, Semgrep, Trivy)
- [ ] Bilingual (`VI | EN`) and Theme (`Light | Dark | System`) parity preserved for UI changes

## Architectural & Security Checklist
- [ ] Preserves 13 business microservices + 1 API Gateway boundary (no cross-schema SQL joins)
- [ ] No secrets, tokens, private customer scans, or unapproved security suppressions introduced
- [ ] Any unrun/blocked checks or external dependencies are documented honestly below

## Notes / Known Limitations
<!-- Mention partial scopes, environmental constraints, or follow-ups honestly. -->

# Morrow & Mason Renovation Studio

Morrow & Mason is an independent bilingual remodeling studio product preview. It demonstrates a
portfolio, material selection lab, and quote-first scope builder without pretending to book a crew,
take payment, verify permits, or transmit a real project brief.

## Local checks

```text
npm test
```

The published product is reviewed through the CGC Review Portal route, not a technical Site origin.

This project deploys as a self-contained Worker. For a private Site deployment, package only the
hosting manifest and built Worker with `scripts/package-worker-archive.mjs`; the Worker already
contains the HTML, styles, scripts and local image data it serves. The package test checks that no
duplicate static build files enter the archive. This reduces deployment artifact size; it does not
change visitor transfer or browser behavior.

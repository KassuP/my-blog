
/* =====================================================
   SAKIKO'S BLOG
   Hugo + PaperMod
   Typography: Cormorant Garamond + HanaMin
   Font format: TTF
   ===================================================== */


/* =====================================================
   1. FONT FACE
   ===================================================== */

/* ---------- Cormorant Garamond ---------- */

@font-face {
    font-family: "Cormorant Garamond";
    src: url("/fonts/CormorantGaramond-Regular.ttf")
         format("truetype");
    font-weight: 400;
    font-style: normal;
    font-display: swap;
}

@font-face {
    font-family: "Cormorant Garamond";
    src: url("/fonts/CormorantGaramond-Medium.ttf")
         format("truetype");
    font-weight: 500;
    font-style: normal;
    font-display: swap;
}

@font-face {
    font-family: "Cormorant Garamond";
    src: url("/fonts/CormorantGaramond-SemiBold.ttf")
         format("truetype");
    font-weight: 600;
    font-style: normal;
    font-display: swap;
}

@font-face {
    font-family: "Cormorant Garamond";
    src: url("/fonts/CormorantGaramond-Italic.ttf")
         format("truetype");
    font-weight: 400;
    font-style: italic;
    font-display: swap;
}


/* ---------- HanaMin A ---------- */

@font-face {
    font-family: "HanaMin";
    src: url("/fonts/HanaMinA.ttf")
         format("truetype");
    font-weight: 400;
    font-style: normal;
    font-display: swap;
}


/* ---------- HanaMin B ---------- */

@font-face {
    font-family: "HanaMin";
    src: url("/fonts/HanaMinB.ttf")
         format("truetype");
    font-weight: 400;
    font-style: normal;
    unicode-range: U+20000-2FFFF;
    font-display: swap;
}


/* =====================================================
   2. GLOBAL FONT VARIABLES
   ===================================================== */

:root {
    --font-serif:
        "Cormorant Garamond",
        "HanaMin",
        "Times New Roman",
        serif;

    --font-mono:
        "JetBrains Mono",
        "SFMono-Regular",
        Consolas,
        monospace;
}


/* =====================================================
   3. BODY
   ===================================================== */

body {
    font-family: var(--font-serif);
    font-size: 18px;
    line-height: 1.8;
    font-weight: 400;
}


/* =====================================================
   4. HEADINGS
   ===================================================== */

h1, h2, h3, h4, h5, h6 {
    font-family: var(--font-serif);
    font-weight: 600;
    line-height: 1.35;
}

h1 {
    font-size: 2.4rem;
}

h2 {
    font-size: 1.9rem;
}

h3 {
    font-size: 1.55rem;
}

h4 {
    font-size: 1.3rem;
}


/* =====================================================
   5. NAVIGATION
   ===================================================== */

.nav,
#menu,
.logo,
.breadcrumbs {
    font-family: var(--font-serif);
}

.logo {
    font-weight: 600;
}

#menu {
    font-size: 1.1rem;
}


/* =====================================================
   6. HOME PAGE
   ===================================================== */

.profile .profile_inner h1 {
    font-family: var(--font-serif);
    font-weight: 600;
}

.profile .profile_inner span {
    font-family: var(--font-serif);
    font-size: 1.2rem;
}

.profile .buttons {
    font-family: var(--font-serif);
}


/* =====================================================
   7. POST LIST
   ===================================================== */

.post-entry .entry-header h2 {
    font-family: var(--font-serif);
    font-weight: 600;
}

.post-entry .entry-content {
    font-family: var(--font-serif);
    font-size: 1.05rem;
    line-height: 1.7;
}

.post-meta {
    font-family: var(--font-serif);
    font-size: 0.95rem;
}


/* =====================================================
   8. ARTICLE CONTENT
   ===================================================== */

.post-title {
    font-family: var(--font-serif);
    font-weight: 600;
    line-height: 1.3;
}

.post-content {
    font-family: var(--font-serif);
    font-size: 18px;
    line-height: 1.9;
}

.post-content p {
    margin-bottom: 1.3em;
}

.post-content h2 {
    margin-top: 2em;
    margin-bottom: 0.8em;
}

.post-content h3 {
    margin-top: 1.6em;
    margin-bottom: 0.7em;
}

.post-content h4 {
    margin-top: 1.4em;
}

.post-content blockquote {
    font-family: var(--font-serif);
    font-style: italic;
    line-height: 1.8;
}


/* =====================================================
   9. LINKS
   ===================================================== */

.post-content a {
    text-decoration-thickness: 1px;
    text-underline-offset: 3px;
}


/* =====================================================
   10. CODE BLOCKS
   ===================================================== */

code, pre, kbd, samp {
    font-family: var(--font-mono) !important;
    font-size: 0.9em;
}

.post-content pre {
    line-height: 1.6;
}

.post-content code {
    line-height: 1.5;
}


/* =====================================================
   11. TABLES
   ===================================================== */

.post-content table {
    font-family: var(--font-serif);
    font-size: 1rem;
}


/* =====================================================
   12. MATHEMATICAL FORMULAS
   ===================================================== */

/* Preserve KaTeX and MathJax's own mathematical fonts */

.katex,
.MathJax,
.MathJax_Display {
    font-family: initial;
}


/* =====================================================
   13. FOOTER
   ===================================================== */

.footer {
    font-family: var(--font-serif);
    font-size: 0.95rem;
}


/* =====================================================
   14. RESPONSIVE TYPOGRAPHY
   ===================================================== */

@media screen and (max-width: 768px) {

    body {
        font-size: 16px;
    }

    .post-content {
        font-size: 17px;
        line-height: 1.85;
    }

    h1 {
        font-size: 2rem;
    }

    h2 {
        font-size: 1.65rem;
    }

    h3 {
        font-size: 1.4rem;
    }

}

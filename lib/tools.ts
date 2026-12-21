// Tool metadata for SEO
// Used by app/(marketing)/tools/[tool]/layout.tsx to generate dynamic metadata

export interface ToolMeta {
  title: string;
  desc: string;
  icon: string;
  badge?: string;
  category: string;
  external?: boolean;
  url?: string;
  /** Full description for DescriptionSection (HTML allowed) */
  description?: string;
  /** How-to-use steps for HowToUseSection */
  howToUse?: { heading: string; text: string }[];
  /** Use case cards for UseCasesSection */
  useCases?: { title: string; text: string }[];
  /** FAQ items for FAQSection */
  faq?: { q: string; a: string }[];
  /** Related tool IDs for RelatedToolsSection */
  relatedTools?: string[];
  /** Slug of the matching tool guide at /blog/tools/<slug> (see public/data/tool-blogs) */
  guideSlug?: string;
  /** Star rating 1-5, used for homepage Top Tools ranking */
  stars?: number;
  /** SEO-optimized title (for <title> tag) */
  seoTitle?: string;
  /** SEO-optimized description (150-160 chars, for <meta description>) */
  seoDesc?: string;
  /** SEO keywords array for <meta keywords> */
  seoKeywords?: string[];
}

// Category constants — the data now lives in lib/tool-categories.ts so that
// client components can import categories without bundling the whole toolMeta
// record (≈500 KB of prose). Re-exported here so every existing import of
// `CATEGORIES` / `CATEGORY_LIST` / `CategoryKey` from "@/lib/tools" still works.
import { CATEGORIES, CATEGORY_LIST } from "./tool-categories";
export { CATEGORIES, CATEGORY_LIST };
export type { CategoryKey } from "./tool-categories";

export const toolMeta: Record<string, ToolMeta> = {
  // ==================== Encryption & Hashing ====================
  "aes-des": {
    title: "AES/DES Encrypt",
    desc: "Symmetric encryption tool",
    icon: "🔒",
    category: CATEGORIES.encryption,
    stars: 5,
    seoTitle: "AES/DES Encrypt & Decrypt Free — Online Symmetric Encryption",
    seoDesc: "Free AES & DES encryption tool online. Encrypt and decrypt text or files in browser. Supports ECB/CBC modes, 128/256-bit keys. No upload, 100% client-side.",
    seoKeywords: [
    "AES encryption online free no signup",
    "DES encrypt decrypt text online",
    "symmetric encryption tool free browser",
    "AES-256 online tool no registration",
    "encrypt text online free tool",
    "AES ECB mode online free",
    "AES CBC mode online free",
    "DES encryption online decrypt",
    "free AES tool online no upload",
    "client side AES encryption online",
    "secure text encryption online free",
    "AES vs DES which is better",
    "encrypt file online free AES",
    "decrypt AES online free tool",
    "AES 128 192 256 bit online",
    "free online AES encrypt decrypt"
  ],
    description: "Encrypt and decrypt text or files using AES (Advanced Encryption Standard) and DES (Data Encryption Standard) algorithms. Supports multiple key sizes and modes (ECB, CBC). All processing happens in your browser — no data is sent to our servers.",
    howToUse: [
      { heading: "Paste or type text", text: "Enter the text you want to encrypt in the input box." },
      { heading: "Choose algorithm & mode", text: "Select AES or DES, then pick a mode (ECB / CBC). AES supports 128/192/256-bit keys." },
      { heading: "Set a secret key", text: "Enter a passphrase. For AES-256, use a 32+ character key for maximum security." },
      { heading: "Encrypt / Decrypt", text: "Click the button. The result appears instantly and can be copied or downloaded." },
    ],
    useCases: [
      { title: "Secure messaging", text: "Encrypt sensitive text before sending over email or chat." },
      { title: "Password storage", text: "Encrypt passwords locally before storing them in a file." },
      { title: "Learning & teaching", text: "Experiment with classical encryption algorithms to understand how they work." },
    ],
    faq: [
      { q: "Is AES-256 secure?", a: "Yes. AES-256 is considered military-grade and is widely used by governments and financial institutions worldwide." },
      { q: "Should I use AES or DES?", a: "AES. DES uses a 56-bit key, which modern hardware can brute-force, so it is only worth using for learning or for reading legacy data. AES at 128-bit or above is the right choice for anything real." },
      { q: "Which key size should I choose — 128, 192 or 256 bit?", a: "128-bit is already sufficient for any practical purpose and is the fastest of the three. Pick 192 or 256-bit when a compliance rule or internal policy requires it. AES does not define key sizes beyond 256-bit." },
      { q: "What is the difference between ECB and CBC?", a: "ECB (Electronic Codebook) encrypts identical blocks identically — it leaks patterns. CBC (Cipher Block Chaining) XORs each block with the previous one, making it much more secure." },
      { q: "Does this tool store my data?", a: "No. All encryption and decryption happens entirely in your browser. Nothing is uploaded to any server." },
      { q: "Is this encryption tool free, and do I need an account?", a: "It is free, with no account, no sign-up and no email required. Both encryption and decryption run locally in your browser, so there is no server processing to charge for or to limit." },
    ],
    relatedTools: ["base64", "hash", "bcrypt", "jwt"],
  },

  "bcrypt": {
    title: "Bcrypt Hash",
    desc: "Bcrypt password hashing",
    icon: "🔑",
    category: CATEGORIES.encryption,
    stars: 4,
    seoTitle: "Bcrypt Hash Tool Free — Password Hashing Online",
    seoDesc: "Free bcrypt password hashing tool online. Securely hash passwords with adjustable cost factor. GPU-resistant, client-side processing. No signup required.",
    seoKeywords: [
    "bcrypt hash password online free",
    "bcrypt password hashing tool free",
    "bcrypt cost factor online tool",
    "secure password hashing bcrypt free",
    "bcrypt hash generator online",
    "bcrypt verify password online",
    "GPU resistant password hashing free",
    "bcrypt online tool no signup",
    "password hash bcrypt client side",
    "free bcrypt hashing tool online",
    "bcrypt work factor adjustment free",
    "online bcrypt password hash generator"
  ],
    description: "Hash passwords securely with bcrypt — the gold standard for password storage. Features adjustable cost factor (work factor) to keep up with Moore's law. Never store plain-text passwords again.",
    howToUse: [
      { heading: "Enter a password", text: "Type the password you want to hash in the input box." },
      { heading: "Set cost factor", text: "Choose a work factor (10-12 is recommended for most use cases). Higher = slower but more secure." },
      { heading: "Generate hash", text: "Click Hash. The bcrypt hash appears instantly. Copy it for storage." },
      { heading: "Verify a hash", text: "Paste a bcrypt hash and the original password to verify they match." },
    ],
    useCases: [
      { title: "User registration", text: "Hash user passwords before storing them in your database." },
      { title: "Password migration", text: "Re-hash passwords with a higher cost factor during login to upgrade security over time." },
      { title: "Security auditing", text: "Verify that stored password hashes use a secure cost factor." },
    ],
    faq: [
      { q: "What cost factor should I use?", a: "In 2026, a cost factor of 12-14 is recommended for new passwords. Test on your production hardware to balance security and latency." },
      { q: "Can I verify a password against an existing bcrypt hash?", a: "Yes. Paste the stored hash together with the candidate password and the tool reports whether they match. The comparison runs locally, so the hash never leaves your machine." },
      { q: "Is bcrypt still secure?", a: "Yes. bcrypt is still considered secure when used with a proper cost factor. It is resistant to GPU-based brute force attacks." },
      { q: "Should I use salt?", a: "bcrypt automatically generates and embeds a secure random salt. You don't need to manage salts separately." },
      { q: "Are the passwords I type uploaded anywhere?", a: "No. Hashing and verification both run in your browser using client-side JavaScript. No password, hash or plaintext is transmitted to a server." },
      { q: "Is this bcrypt tool free, and do I need an account?", a: "It is free and needs no account or sign-up. Because hashing happens locally there is no server-side quota or usage limit." },
    ],
    relatedTools: ["hash", "aes-des", "jwt"],
  },

  "hash": {
    title: "Hash Tool",
    desc: "Multiple hash algorithms",
    icon: "#️",
    category: CATEGORIES.encryption,
    seoTitle: "Hash Generator Free — MD5/SHA256/SHA512 Online",
    seoDesc: "Free hash generator online. Generate MD5, SHA-1, SHA-256 and SHA-512 hashes from text, all four at once. 100% client-side, no upload.",
    seoKeywords: ["hash generator online free", "MD5 online tool", "SHA256 hash online", "SHA-1 hash generator", "SHA-512 generator free", "Craftisle hash tool"],
    description: "Generate MD5, SHA-1, SHA-256 and SHA-512 hashes from the same text in one pass. Useful for reproducing published checksums, comparing duplicate content and understanding how Git identifies commits. 100% client-side.",
    howToUse: [
      { heading: "Paste or type input", text: "Enter the text you want to hash into the input box." },
      { heading: "Run the calculation", text: "All four digests are computed at once — no algorithm picker to get wrong." },
      { heading: "Copy the hash you need", text: "Each result appears in hexadecimal with a copy button." },
    ],
    useCases: [
      { title: "Reproducing published checksums", text: "Check text against a checksum published by an existing system or build pipeline." },
      { title: "Duplicate detection", text: "Compare hashes of two blocks of content to see whether they are identical." },
      { title: "Git commit verification", text: "Understand how Git uses SHA-1/SHA-256 to identify commits." },
    ],
    faq: [
      { q: "Is MD5 secure?", a: "No. MD5 has known collision vulnerabilities. Use SHA-256 or SHA-512 for security. MD5 is OK for non-security checksums." },
      { q: "Which algorithms does this tool support?", a: "MD5, SHA-1, SHA-256 and SHA-512. All four are computed from the same input at once." },
      { q: "Can I hash a file with this tool?", a: "No. It hashes text you type or paste. For file checksums, use a dedicated checksum utility." },
      { q: "Is my data private?", a: "Yes. All hashing happens in your browser. Nothing is uploaded." },
    ],
    guideSlug: "hash-algorithms",
    relatedTools: ["bcrypt", "aes-des", "base64"],
  },

  "jwt": {
    title: "JWT Decoder",
    desc: "JSON Web Token decoder",
    icon: "🔐",
    category: CATEGORIES.encryption,
    seoTitle: "JWT Decoder Free — Debug JSON Web Tokens",
    seoDesc: "Free JWT decoder online. Inspect header, payload and signature of JSON Web Tokens. Check expiration. Debug authentication flows in browser.",
    seoKeywords: ["JWT decoder online free", "decode JWT token", "JWT payload viewer", "JSON web token debugger", "JWT expiration check", "Craftisle JWT tool"],
    description: "Decode and inspect JSON Web Tokens (JWT) in your browser. Reads the header and payload of any token instantly. Signature verification is not performed — the token's signature is a cryptographic check that requires the signing key, so verify it on your backend with a proper JWT library. Essential for debugging authentication flows.",
    howToUse: [
      { heading: "Paste a JWT", text: "Copy and paste the JWT string (starts with eyJ...) into the decoder." },
      { heading: "View decoded parts", text: "The header (alg, typ) and payload (sub, exp, iat) are displayed in readable JSON." },
      { heading: "Check expiration", text: "The tool highlights if the token is expired based on the exp claim." },
    ],
    useCases: [
      { title: "API debugging", text: "Inspect JWT payloads returned from authentication endpoints." },
      { title: "Security auditing", text: "Verify that JWTs don't contain sensitive data in the payload (they are signed, not encrypted)." },
      { title: "Learning JWT structure", text: "Understand the three parts of a JWT: header, payload, signature." },
    ],
    faq: [
      { q: "Can I verify the signature?", a: "This tool decodes (base64url) but doesn't verify signatures. For signature verification, use your backend's JWT library with the secret key." },
      { q: "Is a JWT encrypted?", a: "No. JWT payloads are only base64url-encoded, not encrypted. Anyone can decode them. Never put secrets in a JWT payload." },
      { q: "What does exp mean?", a: "exp is the expiration time (Unix timestamp). After this time, the token should be rejected by the server." },
    
      { q: "Are the tokens I paste uploaded?", a: "No — and that matters here, since a JWT is a live credential. Decoding happens entirely in your browser; the token is never transmitted." },],
    relatedTools: ["aes-des", "base64", "hash"],
  },

  // ==================== Formatters ====================
  "json-formatter": {
    title: "JSON Formatter",
    desc: "JSON beautify and minify",
    icon: "📋",
    badge: "Hot",
    category: CATEGORIES.formatter,
    seoTitle: "JSON Formatter & Validator Free Online",
    seoDesc: "Free JSON formatter and validator online. Beautify, minify, tree view. Validate JSON syntax with line numbers. No upload — 100% browser-based.",
    seoKeywords: [
    "JSON formatter online free",
    "JSON validator online free",
    "beautify JSON online free",
    "minify JSON online free",
    "JSON tree view online free",
    "validate JSON syntax online",
    "JSON formatter no signup free",
    "format JSON online pretty",
    "JSON minify online free tool",
    "JSON validator line number",
    "free JSON tool browser based",
    "JSON error checker online",
    "format JSON online no upload",
    "online JSON beautifier free"
  ],
    description: "Instantly format, validate, and minify JSON data in your browser. Features syntax highlighting, error detection with line numbers, tree view for exploring nested structures, and one-click copy or download. No file uploads — your data never leaves your device.",
    howToUse: [
      { heading: "Paste or type JSON", text: "Type or paste JSON into the left editor panel. You can also drag and drop a .json file." },
      { heading: "Auto-format", text: "The tool auto-detects if the JSON is valid. If valid, it beautifies immediately. If invalid, it highlights the error line." },
      { heading: "Adjust settings", text: "Set indentation (2 spaces, 4 spaces, or tab) and toggle tree view on/off." },
      { heading: "Copy or download", text: "Click Copy to copy to clipboard, or Download to save as a .json file." },
    ],
    useCases: [
      { title: "API debugging", text: "Quickly format minified API responses to readable JSON for debugging." },
      { title: "Config file editing", text: "Beautify package.json, tsconfig.json, or other config files before committing." },
      { title: "Data exploration", text: "Use tree view to explore complex nested JSON structures from APIs or databases." },
    ],
    faq: [
      { q: "Should I beautify or minify my JSON?", a: "Beautify when a person needs to read it — debugging an API response, editing a config file, or reviewing a diff. Minify when a machine will consume it: stripping the indentation and line breaks that beautifying adds makes the payload smaller. You can switch between the two in one click." },
      { q: "What kind of errors will it catch?", a: "Syntax errors — a missing comma, an unclosed brace or bracket, a trailing comma, a single-quoted string, or an unquoted key. The message includes the line number so you can jump straight to it. It does not check whether your data matches a schema." },
      { q: "Is there a size limit?", a: "The tool uses your browser's memory. For files over ~10 MB, consider splitting them first. Most JSON responses from APIs are well under this limit." },
      { q: "Does it validate JSON schema?", a: "It validates syntax (is this valid JSON?), but not schema (does it match a specific structure?). For schema validation, use a dedicated JSON Schema tool." },
      { q: "Is my data private?", a: "Yes. All formatting happens locally in your browser. Nothing is uploaded to any server." },
      { q: "Is the JSON formatter free, and do I need an account?", a: "It is free, with no account, no sign-up and no email required. Formatting runs entirely in your browser, so nothing is uploaded and there is no server-side usage limit." },
      { q: "How do I convert XML to JSON?", a: "Use our XML to JSON converter at /tools/json-to-xml — it runs entirely in your browser with no upload." },
      { q: "How do I escape or unescape a JSON string?", a: "Use our JSON Escape tool at /tools/json-escape to safely escape strings for embedding in code." },
    ],
    guideSlug: "json-formatter",
    relatedTools: ["csv-json", "yaml-formatter", "sql-formatter", "json-to-xml", "escape-json"],
  },
  "json-minify": {
    useCases: [{title: "Shrinking payloads",text: "Remove whitespace before sending JSON over a query string, a log line or an HTTP header, where every byte counts."},{title: "Comparing two files",text: "Minify both sides when you want to know whether two JSON files differ in content rather than in formatting."},{title: "Cleaning up pasted data",text: "Strip the indentation a copy-paste from a code editor leaves behind before you feed the data into another tool."}],
    title: "Minify JSON",
    desc: "Remove whitespace from JSON",
    icon: "📦",
    category: CATEGORIES.json,
    seoTitle: "Minify JSON Free — Online Tool",
    seoDesc: "Free minify JSON online tool. Remove whitespace from JSON. 100% browser-based.",
    seoKeywords: ["minify json", "compress json", "json minifier", "remove whitespace"],
    description: "Remove whitespace from JSON to make it compact.",
    howToUse: [
      { heading: "Enter JSON", text: "Type or paste JSON to minify." },
      { heading: "Process", text: "Click Minify to remove whitespace." },
      { heading: "Copy Result", text: "Copy the minified JSON." }
    ],
    faq: [
      { q: "What does minify do?", a: "Minify removes all unnecessary whitespace from JSON, making it compact." },
      { q: "Is the original JSON validated?", a: "Yes, the input must be valid JSON before minification." },
    
      { q: "Is it safe to paste JSON with API keys in it?", a: "Yes. Minifying runs in your browser, so the JSON — including anything sensitive in it — is never transmitted." },],
    relatedTools: ["json-formatter", "json-validator", "yaml-formatter"]
  },

  "json-comparison": {
    useCases: [{title: "Reviewing API responses",text: "Diff a response from the current build against one from a previous deploy to see exactly what changed."},{title: "Checking config drift",text: "Confirm that two environment or configuration files really differ only where you expect them to."},{title: "Merging two data sets",text: "Find the conflicting fields before you combine two JSON payloads into one."}],
    title: "JSON Compare",
    desc: "Compare two JSON objects and find differences",
    icon: "🔍",
    category: CATEGORIES.json,
    seoTitle: "JSON Compare Free — Online Tool",
    seoDesc: "Free JSON compare online tool. Compare two JSON objects and find differences. 100% browser-based.",
    seoKeywords: ["json compare", "compare json", "json diff", "json difference"],
    description: "Compare two JSON objects and find differences between them.",
    howToUse: [
      { heading: "Enter JSON", text: "Type or paste two JSON objects to compare." },
      { heading: "Compare", text: "Click Compare to find differences." },
      { heading: "Review", text: "Review the differences in text or JSON format." }
    ],
    faq: [
      { q: "What format is the output?", a: "You can choose text (human-readable) or JSON (structured) output format." },
      { q: "Does it support nested objects?", a: "Yes, the tool recursively compares nested objects and arrays." },
    
      { q: "Do the two JSON objects I compare get uploaded?", a: "No. Both are parsed and diffed locally in your browser; nothing is sent to a server." },],
    relatedTools: ["json-formatter", "json-validator", "diff"]
  },

  "html-formatter": {
    title: "HTML Formatter",
    desc: "HTML code beautify and minify",
    icon: "🌐",
    category: CATEGORIES.formatter,
    seoTitle: "HTML Formatter Free — Beautify & Minify Online",
    seoDesc: "Free HTML formatter online. Beautify or minify HTML code with adjustable indentation. Supports HTML5, JSX, Angular/Vue templates. 100% browser-based.",
    seoKeywords: [
        "html formatter online free",
        "beautify html online free",
        "html minifier online free",
        "format html code online",
        "html pretty print tool free",
        "indent html online free",
        "html beautifier no signup",
        "minify html online free tool",
        "clean up html code online free",
        "html formatter browser based"
      ],
    description: "Beautify or minify HTML code with adjustable indentation. Removes extra whitespace, normalizes tags, and makes your HTML readable or production-ready. Supports HTML5, JSX-style tags, and Angular/Vue templates.",
    howToUse: [
      { heading: "Paste HTML code", text: "Type or paste your HTML/JSX code into the input editor." },
      { heading: "Choose mode", text: "Select Beautify (readable) or Minify (compact) mode." },
      { heading: "Adjust indentation", text: "Set indentation to 2 spaces, 4 spaces, or tab." },
      { heading: "Copy result", text: "Copy the formatted HTML or download as a .html file." },
    ],
    useCases: [
      { title: "Code cleanup", text: "Beautify minified HTML from production builds for debugging." },
      { title: "Production optimization", text: "Minify HTML to reduce file size and improve page load speed." },
      { title: "JSX/TSX formatting", text: "Format React JSX code that contains HTML-like tags." },
    ],
    faq: [
      { q: "Does it fix broken HTML?", a: "No. This tool formats valid HTML. For fixing broken HTML, use an HTML validator or linter first." },
      { q: "Does it handle embedded CSS/JS?", a: "Yes. It preserves <style> and <script> content and formats the HTML tags around them." },
      { q: "Is my code stored?", a: "No. All processing is in your browser. Nothing is sent to a server." },
    ],
    relatedTools: ["json-formatter", "sql-formatter", "yaml-formatter"],
  },

  "sql-formatter": {
    title: "SQL Formatter",
    desc: "SQL statement beautifier",
    icon: "🗃",
    category: CATEGORIES.formatter,
    seoTitle: "SQL Formatter Free — Beautify & Format SQL Online",
    seoDesc: "Free SQL formatter online. Beautify or minify SQL queries with customizable indentation. Supports SELECT, INSERT, JOIN. 100% browser-based.",
    seoKeywords: ["SQL formatter online free", "format SQL query online", "SQL beautifier free", "SQL minify online", "SQL formatter no signup", "Craftisle SQL tool"],
    description: "Format SQL queries for readability with customizable indentation, keyword casing (upper/lower), and line break rules. Supports SELECT, INSERT, UPDATE, DELETE, JOIN, and complex subqueries. Essential for code reviews and debugging slow queries.",
    howToUse: [
      { heading: "Paste SQL query", text: "Type or paste your SQL statement into the input area." },
      { heading: "Set formatting options", text: "Choose keyword case (UPPER, lower, or Original), indentation size, and line break style." },
      { heading: "Format", text: "Click Format. The beautified SQL appears in the output panel." },
      { heading: "Copy or download", text: "Copy to clipboard or save as a .sql file." },
    ],
    useCases: [
      { title: "Code reviews", text: "Format messy SQL from PRs to make reviews faster and more accurate." },
      { title: "Debugging slow queries", text: "Beautify complex JOIN queries to understand the execution plan." },
      { title: "ORM output inspection", text: "Format SQL logged by ORMs (Prisma, TypeORM, Django ORM) to understand what queries are being generated." },
    ],
    faq: [
      { q: "Which SQL dialects are supported?", a: "Standard SQL, MySQL, PostgreSQL, SQLite, and SQL Server syntax are all supported." },
      { q: "Does it optimize query performance?", a: "No. It only formats for readability. For performance optimization, use EXPLAIN and indexing strategies." },
      { q: "Is my query data private?", a: "Yes. All formatting happens in your browser. Table names and data in the query are not uploaded." },
    ],
    relatedTools: ["json-formatter", "yaml-formatter", "regex"],
  },

  "yaml-formatter": {
    title: "YAML Formatter",
    desc: "YAML code beautifier",
    icon: "📑",
    category: CATEGORIES.formatter,
    seoTitle: "YAML Formatter Free — Beautify & Validate YAML Online",
    seoDesc: "Free YAML formatter online. Beautify or validate YAML files with proper indentation. Supports Kubernetes, GitHub Actions, Docker Compose. 100% browser-based.",
    seoKeywords: [
        "yaml formatter online free",
        "yaml validator online free",
        "beautify yaml online free",
        "yaml to json converter free",
        "json to yaml converter online",
        "yaml syntax checker online free",
        "format yaml file online",
        "yaml linter online free tool",
        "yaml prettifier no signup",
        "yaml formatter browser based"
      ],
    description: "Beautify or validate YAML files with proper indentation and syntax checking. Essential for Kubernetes manifests, GitHub Actions workflows, Docker Compose files, and any CI/CD configuration. 100% browser-based.",
    howToUse: [
      { heading: "Paste YAML content", text: "Type or paste your YAML into the editor. Drag and drop a .yml or .yaml file." },
      { heading: "Choose action", text: "Select Beautify (format), Validate (check syntax), or Minify." },
      { heading: "Copy result", text: "Copy the formatted YAML or download as a .yaml file." },
    ],
    useCases: [
      { title: "Kubernetes manifests", text: "Format K8s deployment.yml files for consistency across your team." },
      { title: "GitHub Actions", text: "Beautify .github/workflows/*.yml files to make CI/CD pipelines readable." },
      { title: "Docker Compose", text: "Format docker-compose.yml with consistent indentation (YAML is indentation-sensitive!)." },
    ],
    faq: [
      { q: "Why is indentation important in YAML?", a: "YAML uses indentation (not brackets) to denote structure. A misplaced space can break parsing. This tool auto-fixes indentation." },
      { q: "Does it support YAML anchors and aliases?", a: "Yes. Anchors (&) and aliases (*) are preserved and formatted correctly." },
      { q: "Is my data private?", a: "Yes. All processing is in your browser. Sensitive config values are not uploaded." },
    ],
    relatedTools: ["json-formatter", "sql-formatter", "text-formatter"],
  },

  "html-escape": {
    title: "HTML Escape",
    desc: "HTML special character escaping",
    icon: "🏷️",
    category: CATEGORIES.formatter,
    seoTitle: "HTML Escape Free — Escape & Unescape HTML Characters",
    seoDesc: "Free HTML escape tool online. Escape or unescape HTML special characters (&lt;, &gt;, &amp;). Prevent XSS attacks. 100% browser-based.",
    seoKeywords: [
        "html escape online free",
        "escape html characters online",
        "html entity encoder free",
        "convert html to entities online",
        "html special characters escape tool",
        "free html escape browser based",
        "html escape no signup free",
        "encode html entities online free",
        "html escape for developers free",
        "escape html tags online free tool"
      ],
    description: "Escape or unescape HTML special characters (<, >, &, \", ') for safe rendering in browsers. Prevents XSS attacks by converting special characters to their HTML entity equivalents. Also handles URL encoding/decoding.",
    howToUse: [
      { heading: "Paste your text", text: "Type or paste text containing HTML special characters." },
      { heading: "Choose direction", text: "Select Escape (convert < to &lt;) or Unescape (convert &lt; to <)." },
      { heading: "Get result", text: "The converted text appears instantly. Copy or download." },
    ],
    useCases: [
      { title: "XSS prevention", text: "Escape user-generated content before rendering it in HTML pages." },
      { title: "Code documentation", text: "Escape HTML tags in code comments or Markdown documentation so they render as text." },
      { title: "XML/HTML generation", text: "Escape dynamic values before inserting them into XML or HTML templates." },
    ],
    faq: [
      { q: "What characters are escaped?", a: "The five special characters: < (less-than), > (greater-than), & (ampersand), \" (double-quote), and ' (single-quote)." },
      { q: "Should I escape on the server or client?", a: "Always escape on the server side. Client-side escaping is a secondary defense, not the primary one." },
      { q: "Is this the same as URL encoding?", a: "No. HTML escaping produces &lt; style entities. URL encoding produces %3C style encodings. Use url-encode for URLs." },
    ],
    relatedTools: ["url-encode", "text-formatter", "regex"],
  },

  // ==================== Converters ====================
  "base64": {
    title: "Base64 Encode/Decode",
    desc: "Base64 string encoding and decoding",
    icon: "🔤",
    badge: "Hot",
    category: CATEGORIES.converter,
    seoTitle: "Base64 Encode/Decode Free — Online Base64 Tool",
    seoDesc: "Free Base64 encoder and decoder online. Encode files or text for safe transmission. Supports file upload, drag-and-drop. 100% browser-based, no signup.",
    seoKeywords: [
        "base64 encode online free",
        "base64 decode online free tool",
        "base64 encoder decoder online",
        "base64 converter free no signup",
        "encode text to base64 online",
        "decode base64 string online free",
        "base64 encode image online free",
        "base64 to text converter free",
        "base64 encoder for developers free",
        "base64 encode file online free tool"
      ],
    description: "The classic Base64 encoder and decoder. Encode files or text for safe transmission in JSON, XML, HTML, or email. Decode Base64 strings back to original data. Supports file upload and drag-and-drop.",
    howToUse: [
      { heading: "Encode text or file", text: "Type text or drag a file into the input area to encode to Base64." },
      { heading: "Decode Base64", text: "Paste a Base64 string to decode it back to original text or download as a file." },
      { heading: "Copy or download", text: "Copy the encoded string to clipboard or download the decoded file." },
    ],
    useCases: [
      { title: "Email attachments", text: "Base64-encode file attachments for MIME email transmission." },
      { title: "HTML image embedding", text: "Convert small images to Base64 data URIs to reduce HTTP requests." },
      { title: "API payloads", text: "Safely encode binary data for inclusion in JSON or XML API requests." },
    ],
    faq: [
      { q: "Does Base64 compress data?", a: "No. Base64 actually increases data size by about 33%. It is for encoding, not compression." },
      { q: "Is Base64 encryption?", a: "No. Base64 is encoding, not encryption. Anyone can decode it. For secure data, use AES or bcrypt." },
      { q: "Is my data private?", a: "Yes. All encoding happens in your browser. Files are never uploaded to any server." },
    ],
    guideSlug: "base64-encode",
    relatedTools: ["image-base64", "url-encode", "csv-json", "text-encoding-converter"],
  },

  "base32": {
    title: "Base32 Encode",
    desc: "Base32 encoding and decoding",
    icon: "🔤",
    category: CATEGORIES.converter,
    seoTitle: "Base32 Encode/Decode Free — Online Base32 Tool",
    seoDesc: "Free Base32 encoder and decoder online. Safe for case-insensitive filesystems and human transcription. 100% browser-based, no upload.",
    seoKeywords: [
        "Base32 encoder online free",
        "Base32 decode online free",
        "Base32 vs Base64 online",
        "encode to Base32 free online",
        "Base32 online tool no signup",
        "free Base32 tool browser based",
        "Base32 decoder online free",
        "Base32 encoding standard online",
        "Base32 online no upload free",
        "convert to Base32 online free",
        "Base32 string decoder online",
        "online Base32 encoder free tool"
      ],
    description: "Encode or decode any text or binary data to and from Base32 format. Base32 uses only uppercase letters A-Z and digits 2-7, making it safe for case-insensitive filesystems and human transcription.",
    howToUse: [
      { heading: "Paste your data", text: "Enter the text or hex data you want to encode, or Base32 string to decode." },
      { heading: "Choose direction", text: "Select Encode (to Base32) or Decode (from Base32)." },
      { heading: "Copy the result", text: "The result appears instantly. Click Copy or Download." },
    ],
    useCases: [
      { title: "File naming", text: "Encode binary data into filenames that are safe across all filesystems." },
      { title: "API tokens", text: "Generate Base32-encoded random tokens for API authentication." },
      { title: "Data transmission", text: "Encode binary data for transmission over channels that only support ASCII." },
    ],
    faq: [
      { q: "Why use Base32 instead of Base64?", a: "Base32 is case-insensitive and doesn't use special characters, making it safer for filenames, DNS names, and human transcription." },
      { q: "Is Base32 the same as Base32Hex?", a: "No. Standard Base32 uses A-Z and 2-7. Base32Hex (RFC 4648) uses 0-9 and A-V. Check which your system expects." },
      { q: "Is my data private?", a: "Yes. All encoding and decoding happens in your browser. Nothing is uploaded." },
    ],
    relatedTools: ["base64", "base58", "radix-converter"],
  },

  "base36": {
    title: "Base36 Encode/Decode",
    desc: "Base36 encoding and decoding",
    icon: "🔢",
    category: CATEGORIES.converter,
    seoTitle: "Base36 Encode/Decode Free — Online Base36 Tool",
    seoDesc: "Free Base36 encoder and decoder online. Convert text to/from Base36 (0-9, A-Z). 100% browser-based, no upload.",
    seoKeywords: [
        "Base36 encoder online free",
        "Base36 decode online free",
        "Base36 converter online free",
        "encode to Base36 free online",
        "Base36 online tool no signup",
        "free Base36 tool browser based",
        "Base36 decoder online free",
        "convert to Base36 online free"
      ],
    description: "Encode or decode any text to and from Base36 format (digits 0-9 and letters A-Z). Base36 is compact and human-friendly for sharing codes.",
    howToUse: [
      { heading: "Paste your text", text: "Enter text to encode, or a Base36 string to decode." },
      { heading: "Choose direction", text: "Select Encode (to Base36) or Decode (from Base36)." },
      { heading: "Copy the result", text: "The result appears instantly. Click Copy." },
    ],
    useCases: [
      { title: "Short codes", text: "Turn arbitrary data into a compact, alphanumeric string." },
      { title: "URL slugs", text: "Generate readable identifiers from numeric or binary data." },
      { title: "Human sharing", text: "Base36 avoids symbols, making codes easy to read and type." },
    ],
    faq: [
      { q: "Base36 vs Base32/Base64?", a: "Base36 uses 0-9 and A-Z only — no special characters and case-insensitive. Base64 is denser; Base32 is safer for case-sensitive systems." },
      { q: "Is my data private?", a: "Yes. All encoding and decoding happens in your browser. Nothing is uploaded." },
      { q: "Can I decode any Base36 string?", a: "As long as it contains only 0-9 and A-Z, yes. Invalid characters are ignored before decoding." },
    ],
    relatedTools: ["base32", "base58", "base64"],
  },

  "base58": {
    title: "Base58 Encode",
    desc: "Base58 encoding and decoding",
    icon: "🔤",
    category: CATEGORIES.converter,
    seoTitle: "Base58 Encode/Decode Free — Bitcoin Base58 Tool",
    seoDesc: "Free Base58 encoder and decoder online. Used in Bitcoin addresses and IPFS hashes. Excludes confusing characters (0,O,I,l). 100% browser-based.",
    seoKeywords: [
        "base58 encode online free",
        "base58 decode online free tool",
        "base58 encoder decoder online",
        "base58 converter free no signup",
        "bitcoin base58 encode online",
        "base58 to text converter free",
        "base58 checksum encoder online",
        "free base58 tool browser based",
        "base58 vs base64 encoder online",
        "base58 encode string online free"
      ],
    description: "Encode or decode data using Base58 — the encoding used in Bitcoin addresses and IPFS hashes. Base58 excludes confusing characters (0, O, I, l) to make manual transcription safer.",
    howToUse: [
      { heading: "Enter your data", text: "Paste the text or hex string you want to encode, or Base58 string to decode." },
      { heading: "Select operation", text: "Choose Encode or Decode." },
      { heading: "Get the result", text: "The result appears instantly. Base58 is more compact than Base64 for the same data." },
    ],
    useCases: [
      { title: "Bitcoin addresses", text: "Understand how Bitcoin public keys are encoded into wallet addresses." },
      { title: "IPFS hashes", text: "Decode IPFS content hashes (CIDv0/v1) for distributed web applications." },
      { title: "Human-readable keys", text: "Generate short, unambiguous identifiers for user-facing systems." },
    ],
    faq: [
      { q: "Why does Bitcoin use Base58?", a: "Base58 avoids confusing characters (0/O/I/l) and doesn't use padding, making it more human-friendly than Base64." },
      { q: "What is the difference between Base58 and Base58Check?", a: "Base58Check adds a 4-byte checksum to detect transcription errors. Bitcoin addresses use Base58Check." },
      { q: "Is this tool affiliated with Bitcoin?", a: "No. This is an independent utility tool. Always verify addresses with official wallet software before sending funds." },
    
      { q: "Is the string I encode uploaded?", a: "No. Base58 encoding and decoding run in your browser; the input never leaves your device." },],
    relatedTools: ["base64", "base32", "hash"],
  },

  "radix-converter": {
    title: "Radix Converter",
    desc: "Multi-base number conversion",
    icon: "🔢",
    category: CATEGORIES.converter,
    seoTitle: "Radix Converter Free — Binary/Octal/Decimal/Hex",
    seoDesc: "Free radix converter online. Convert numbers between binary, octal, decimal, hexadecimal and custom bases (2-36). Essential for programmers.",
    seoKeywords: [
        "radix converter online free",
        "binary to decimal converter online",
        "hex to decimal converter online",
        "number base converter online free",
        "octal converter online free tool",
        "free radix converter browser based",
        "convert number base online free",
        "decimal to binary online free",
        "hexadecimal converter online free",
        "free online radix converter tool",
        "base 2 to base 16 converter online",
        "online number system converter free"
      ],
    description: "Convert numbers between binary (base-2), octal (base-8), decimal (base-10), hexadecimal (base-16), and any custom base (2-36). Essential for programmers working with low-level data, memory addresses, and bit manipulation.",
    howToUse: [
      { heading: "Enter a number", text: "Type a number in any base (binary, hex, decimal, etc.)." },
      { heading: "Set input base", text: "Tell the tool what base your input number is in (e.g., 16 for hex)." },
      { heading: "View all conversions", text: "All base conversions appear simultaneously. Copy any of them." },
    ],
    useCases: [
      { title: "Bitmask debugging", text: "Convert decimal numbers to binary to inspect individual bit flags." },
      { title: "Memory addresses", text: "Convert between decimal and hex when reading core dumps or debugger output." },
      { title: "Color values", text: "Convert hex color codes (#FF5733) to RGB decimal values for CSS or canvas." },
    ],
    faq: [
      { q: "What bases are supported?", a: "Any integer base from 2 to 36. Common ones: base-2 (binary), base-8 (octal), base-10 (decimal), base-16 (hexadecimal)." },
      { q: "Can I convert floating-point numbers?", a: "This tool converts integers. For floating-point, use a dedicated IEEE-754 converter." },
      { q: "What is two's complement?", a: "It is how negative numbers are represented in binary. This tool works with unsigned integers; for signed, use a dedicated signed integer converter." },
    
      { q: "Does converting a number base upload my input?", a: "No. The conversion is done locally in the browser." },],
    relatedTools: ["base64", "base32", "ip-calc"],
  },

  "roman-numeral": {
    title: "Roman Numeral Converter",
    desc: "Convert numbers to/from Roman numerals",
    icon: "Ⅿ",
    category: CATEGORIES.converter,
    seoTitle: "Roman Numeral Converter Free — Online Tool",
    seoDesc: "Free Roman numeral converter online. Convert numbers to Roman numerals and back (1-3999). 100% browser-based.",
    seoKeywords: [
        "roman numeral converter online free",
        "number to roman numeral online",
        "roman numeral to number online",
        "roman numerals converter no signup free",
        "free roman numeral tool browser",
        "convert to roman numerals online",
        "roman numeral calculator online free",
        "year to roman numeral online free"
      ],
    description: "Convert Arabic numbers (1-3999) to Roman numerals and Roman numerals back to numbers. Useful for clocks, book chapters, movie copyright years, and monuments.",
    howToUse: [
      { heading: "Enter a value", text: "Type a number (1-3999) or a Roman numeral like MMXXIV." },
      { heading: "Choose direction", text: "Click Number to Roman or Roman to Number." },
      { heading: "Read the result", text: "The converted value appears instantly." },
    ],
    useCases: [
      { title: "Copyright years", text: "Convert a year (e.g., 2026) to Roman numerals for film or book credits." },
      { title: "Clock faces", text: "Read and write Roman numerals used on traditional clocks." },
      { title: "Outlines and chapters", text: "Number sections or volumes in the classic style." },
    ],
    faq: [
      { q: "What range is supported?", a: "Integers from 1 to 3999. Roman numerals have no standard notation for zero or values above 3999." },
      { q: "Is 2026 MMXXVI or MMXXIV?", a: "2026 is MMXXVI. MMXXIV is 2024. The converter computes the correct form automatically." },
      { q: "Does it run locally?", a: "Yes. All conversion happens in your browser." },
    ],
    relatedTools: ["radix-converter", "unix-to-date", "time-between-dates"],
  },

  "csv-json": {
    title: "CSV/JSON Converter",
    desc: "Convert between CSV and JSON",
    icon: "📊",
    category: CATEGORIES.converter,
    seoTitle: "CSV to JSON Converter Free — Online Data Converter",
    seoDesc: "Free CSV to JSON converter online. Convert CSV data to JSON array and JSON to CSV. Handles nested JSON, custom delimiters. No signup.",
    seoKeywords: [
        "CSV to JSON converter online free",
        "JSON to CSV converter online free",
        "convert CSV to JSON online free",
        "CSV JSON converter no signup free",
        "free CSV JSON converter browser",
        "online CSV to JSON converter free",
        "convert JSON to CSV online free",
        "CSV to JSON array online free",
        "nested JSON CSV converter online",
        "free online CSV JSON tool",
        "custom delimiter CSV converter online",
        "online data format converter free"
      ],
    description: "Convert CSV data to JSON (array of objects) and JSON to CSV. Handles nested JSON, custom delimiters, and auto-detects column types. Essential for data import/export between spreadsheets and APIs.",
    howToUse: [
      { heading: "Paste CSV or JSON", text: "Type or paste CSV data or JSON array into the input area." },
      { heading: "Choose conversion direction", text: "Select CSV → JSON or JSON → CSV." },
      { heading: "Adjust options", text: "Set delimiter (comma, tab, semicolon), and toggle pretty-print for JSON." },
      { heading: "Convert and copy", text: "Click Convert. Copy the result or download as a file." },
    ],
    useCases: [
      { title: "API data export", text: "Convert JSON API responses to CSV for Excel analysis." },
      { title: "Spreadsheet import", text: "Convert CSV exports from Google Sheets to JSON for API consumption." },
      { title: "Data migration", text: "Transform data between systems that use different formats." },
    ],
    faq: [
      { q: "How are nested JSON objects handled?", a: "Nested objects are flattened using dot notation (e.g., user.name) in the CSV output." },
      { q: "What delimiters are supported?", a: "Comma, tab, semicolon, pipe (|), and custom single-character delimiters." },
      { q: "Is there a row limit?", a: "Limited by your browser's memory. For very large files, process in chunks or use a desktop tool." },
    
      { q: "Are my CSV rows uploaded when converting?", a: "No. The conversion runs in your browser, so the rows — including any customer data in them — never leave your machine." },],
    relatedTools: ["json-formatter", "yaml-formatter", "sql-formatter"],
  },

  "url-encode": {
    title: "URL Encode/Decode",
    desc: "URL encoding and decoding",
    icon: "🔗",
    category: CATEGORIES.converter,
    seoTitle: "URL Encode/Decode Free — Percent Encoding Online",
    seoDesc: "Free URL encode and decode tool online. Convert special characters to percent-encoded format (%20). Essential for API requests, query parameters, redirect URLs.",
    seoKeywords: [
        "URL encode online free",
        "URL decode online free tool",
        "percent encoding tool online free",
        "encode URI component online free",
        "URL parameter encoding online free",
        "free URL encode tool browser based",
        "decode URL encoded string online",
        "URL encode no signup free online",
        "online URL encoder decoder free",
        "URL special characters encode online",
        "free online URL encode tool",
        "URL decode online free no upload"
      ],
    description: "Encode or decode URL components safely. Converts special characters to percent-encoded format (%20) or back to readable text. Essential for building API requests, handling query parameters, and debugging redirect URLs.",
    howToUse: [
      { heading: "Paste URL or text", text: "Type or paste the URL or text you want to encode/decode." },
      { heading: "Choose direction", text: "Select Encode (to %20 style) or Decode (from %20 style)." },
      { heading: "Copy result", text: "The result appears instantly. Copy to clipboard." },
    ],
    useCases: [
      { title: "API request building", text: "Properly encode query parameters before appending them to API URLs." },
      { title: "Debugging redirects", text: "Decode encoded URLs in server logs to understand redirect chains." },
      { title: "Email link generation", text: "Encode subject and body parameters in mailto: links." },
    ],
    faq: [
      { q: "What is the difference between encodeURI and encodeURIComponent?", a: "encodeURI preserves URL-special chars (/, :, ?). encodeURIComponent encodes everything — use it for query parameter values." },
      { q: "Should I encode the entire URL?", a: "No. Only encode the path segments and query parameter values. The protocol, domain, and / separators should not be encoded." },
      { q: "Is my data private?", a: "Yes. All encoding happens in your browser." },
    ],
    guideSlug: "url-encoder",
    relatedTools: ["base64", "html-escape", "text-formatter"],
  },

  "image-base64": {
    title: "Image to Base64",
    desc: "Convert images to/from Base64",
    icon: "🖼️",
    category: CATEGORIES.converter,
    seoTitle: "Image to Base64 Free — Convert Image to Base64 Online",
    seoDesc: "Free image to Base64 converter online. Convert PNG, JPG, GIF, WebP to Base64 data URIs. Embed images in HTML/CSS. 100% browser-based.",
    seoKeywords: ["image to Base64 free", "Base64 image converter online", "PNG to Base64", "image data URI generator", "Base64 to image decoder", "Craftisle image tool"],
    description: "Convert images (PNG, JPG, GIF, WebP, SVG) to Base64-encoded strings and back. Useful for embedding images directly in HTML/CSS (data URIs), reducing HTTP requests for small images.",
    howToUse: [
      { heading: "Upload an image", text: "Drag and drop an image file, or click to browse." },
      { heading: "Get Base64 string", text: "The Base64-encoded string appears instantly. Copy or download." },
      { heading: "Decode (optional)", text: "Paste a Base64 string to decode it back to an image file." },
    ],
    useCases: [
      { title: "CSS background images", text: "Embed small images as Base64 data URIs in CSS to eliminate HTTP requests." },
      { title: "HTML email images", text: "Embed images in HTML emails as Base64 to ensure they display without external requests." },
      { title: "API image upload", text: "Encode images as Base64 for JSON APIs that don't support binary file upload." },
    ],
    faq: [
      { q: "When should I NOT use Base64 images?", a: "For images larger than ~10KB, Base64 adds ~33% overhead. Use normal <img> tags with cached files instead." },
      { q: "Which formats are supported?", a: "PNG, JPG/JPEG, GIF, WebP, SVG, BMP, and ICO." },
      { q: "Is my image data private?", a: "Yes. The conversion happens entirely in your browser. The image is not uploaded to any server." },
    ],
    relatedTools: ["base64", "png-to-svg", "image-convert"],
  },

  "png-to-svg": {
    title: "PNG to SVG",
    desc: "Image format conversion",
    icon: "🖼️",
    category: CATEGORIES.converter,
    seoTitle: "PNG to SVG Converter Free — Raster to Vector Online",
    seoDesc: "Free PNG to SVG converter online. Convert raster images to scalable vector format using edge detection. Supports JPG input. 100% browser-based.",
    seoKeywords: [
        "png to svg converter online free",
        "convert png to svg free tool",
        "png to svg online free tool",
        "free png to svg converter",
        "png to svg no signup free",
        "online png to svg tool browser based",
        "convert png image to svg online",
        "free online png svg converter",
        "png to svg converter no upload",
        "png to svg tool for developers free"
      ],
    description: "Convert raster images (PNG, JPG) to scalable SVG format using edge detection and path tracing. Also convert SVG to PNG at custom resolutions. Essential for logos, icons, and graphics that need to scale without quality loss.",
    howToUse: [
      { heading: "Upload an image", text: "Drag and drop a PNG or JPG image. SVG upload is also supported for reverse conversion." },
      { heading: "Adjust tracing settings", text: "Set corner threshold, blur, and path precision for PNG→SVG conversion." },
      { heading: "Convert and download", text: "Click Convert. Preview the result and download as SVG or PNG." },
    ],
    useCases: [
      { title: "Logo conversion", text: "Convert a PNG logo to SVG for crisp rendering at any size." },
      { title: "Icon system", text: "Convert raster icons to SVG for use in React components or icon fonts." },
      { title: "Print preparation", text: "Convert low-res PNGs to vector format for high-quality printing." },
    ],
    faq: [
      { q: "Does PNG to SVG produce perfect vectors?", a: "It produces traced paths that approximate the original. For complex photos, the result may look like an outline drawing rather than a perfect vector." },
      { q: "What is the best use case for PNG→SVG?", a: "Logos, icons, diagrams, and simple graphics with flat colors and sharp edges." },
      { q: "Is my image data private?", a: "Yes. All processing happens in your browser using Canvas and SVG APIs." },
    ],
    relatedTools: ["image-base64", "image-convert", "svg-editor"],
  },

  "ip-radix": {
    title: "IP Radix Converter",
    desc: "IP address radix conversion",
    icon: "🔢",
    category: CATEGORIES.network,
    seoTitle: "IP Radix Converter Free — Decimal/Hex/Binary/Octal",
    seoDesc: "Free IP radix converter online. Convert IPv4/IPv6 addresses between decimal, hex, octal, and binary. Useful for networking and security analysis.",
    seoKeywords: [
        "IP radix converter online free",
        "IPv4 to binary converter online",
        "IPv6 hex converter online free",
        "IP address format conversion online",
        "free IP radix tool browser based",
        "IPv4 decimal to hex online",
        "IPv6 address converter online free",
        "IP address binary converter online",
        "free online IP converter tool",
        "octal IP notation converter online",
        "online IP address format converter",
        "IPv4 to IPv6 converter online free"
      ],
    description: "Convert IP addresses between decimal, hex, octal, and binary representations. Useful for understanding how IP addresses are stored in memory, analyzing low-level network data, and working with historical systems that use octal IP notation.",
    howToUse: [
      { heading: "Enter an IP address", text: "Type an IPv4 address (e.g., 192.168.1.1) or IPv6 address." },
      { heading: "View conversions", text: "All radix representations appear: decimal, hex, octal, binary." },
      { heading: "Copy any format", text: "Click to copy the representation you need." },
    ],
    useCases: [
      { title: "Low-level networking", text: "Understand how IP addresses are represented in system memory or packet captures." },
      { title: "Security analysis", text: "Decode obfuscated IP addresses in malware C2 configurations that use hex or decimal notation." },
      { title: "Historical systems", text: "Work with legacy systems that accept octal IP notation (ping 0300.0250.0001.0001)." },
    ],
    faq: [
      { q: "What is 0x7F000001?", a: "That is 127.0.0.1 (localhost) in hexadecimal. The tool shows all representations side-by-side." },
      { q: "Does this work for IPv6?", a: "Yes. IPv6 addresses are shown in expanded hex, compressed hex, and binary." },
      { q: "Is this useful for subnetting?", a: "Use ip-calc for subnet math. This tool is for format conversion only." },
    ],
    relatedTools: ["ip-calc", "radix-converter", "user-agent"],
  },

  // ==================== Number Tools (omni-tools port) ====================
  "byte-converter": {
    title: "Byte Converter",
    desc: "Convert between bytes, KB, MB, GB, TB, PB",
    icon: "💾",
    category: CATEGORIES.converter,
    stars: 4,
    seoTitle: "Byte Converter Free — Online Tool",
    seoDesc: "Free byte converter online tool. Convert between bytes, KB, MB, GB, TB, PB. Supports binary (1024) conversion.",
    seoKeywords: ["byte converter online free", "MB to GB converter", "KB to MB converter", "data size converter free", "bytes to megabytes online"],
    description: "Convert data sizes between Bytes, Kilobytes (KB), Megabytes (MB), Gigabytes (GB), Terabytes (TB), and Petabytes (PB). Uses binary conversion (1 KB = 1024 B). Essential for understanding file sizes, storage capacity, and data transfer rates.",
    howToUse: [
      { heading: "Enter a number", text: "Type the number you want to convert in the input box." },
      { heading: "Select units", text: "Choose the source unit (From) and target unit (To)." },
      { heading: "Set precision", text: "Adjust decimal places for the output (default: 4)." },
      { heading: "Convert", text: "Click Convert. The result appears instantly." },
    ],
    useCases: [
      { title: "File size understanding", text: "Convert file sizes from bytes to human-readable units (MB, GB)." },
      { title: "Storage capacity planning", text: "Calculate how many GB a TB drive can hold, accounting for filesystem overhead." },
      { title: "Data transfer estimation", text: "Estimate transfer time by converting file sizes to bandwidth-friendly units." },
    ],
    faq: [
      { q: "Why does 1 KB = 1024 B, not 1000 B?", a: "Computers use binary, so 1 KB = 2^10 = 1024 bytes. This is the standard in most operating systems and programming languages. Some contexts (hard drive manufacturing) use decimal (1 KB = 1000 B)." },
      { q: "What is the difference between MB and MiB?", a: "MB (megabyte) = 1000^2 bytes (decimal). MiB (mebibyte) = 1024^2 bytes (binary). This tool uses the binary standard (1024), which is most common in software." },
    
      { q: "Is my input sent anywhere?", a: "No. The arithmetic runs in your browser and nothing is transmitted." },],
    relatedTools: ["radix-converter", "string-statistic"],
  },

  "sum": {
    title: "Sum Numbers",
    desc: "Calculate sum of numbers in text",
    icon: "➕",
    category: CATEGORIES.converter,
    stars: 4,
    seoTitle: "Sum Numbers Free — Online Tool",
    seoDesc: "Free sum numbers online tool. Calculate sum of numbers extracted from text. Smart mode finds all numbers automatically.",
    seoKeywords: ["sum numbers online free", "add numbers in text", "calculate sum online free", "number sum tool free", "running sum calculator online"],
    description: "Calculate the sum of numbers in text. Smart mode automatically extracts all numbers from text (e.g. 'I have 3 apples and 5 oranges' → sum = 8). Delimiter mode splits by a separator (comma, space, etc.). Also supports running sum (cumulative).",
    howToUse: [
      { heading: "Enter text or numbers", text: "Type or paste text containing numbers, or enter numbers directly." },
      { heading: "Choose extraction mode", text: "Smart mode: extracts all numbers from text. Delimiter mode: splits by separator." },
      { heading: "Compute", text: "Click Compute Sum. The result appears in the output." },
      { heading: "Running sum (optional)", text: "Enable 'Running sum' to see cumulative sum after each number." },
    ],
    useCases: [
      { title: "Quick addition", text: "Add up numbers in a paragraph or list without manual calculation." },
      { title: "Data analysis", text: "Sum values from copied spreadsheet data or CSV exports." },
      { title: "Expense tracking", text: "Sum expenses listed in a text document or notes." },
    ],
    faq: [
      { q: "What does 'smart mode' do?", a: "Smart mode uses regex to find all numbers in the input text, regardless of surrounding words. Example: 'The 3 items cost $50 each, total $150' → numbers found: 3, 50, 150 → sum = 203." },
      { q: "Does this support decimals and negatives?", a: "Yes. Both positive/negative decimals are supported. Example: '-5.5, 10.2' → sum = 4.7." },
    ],
    relatedTools: ["string-statistic", "byte-converter"],
  },

  // ==================== Developer Tools ====================
  "cron": {
    title: "Cron Expression",
    desc: "Cron job expression builder",
    icon: "⏰",
    category: CATEGORIES.dev,
    seoTitle: "Cron Expression Builder Free — Online Cron Tester",
    seoDesc: "Free cron expression builder & tester online. Build, validate, preview human-readable description & next run times. Supports 5-7 fields. 100% browser-based.",
    seoKeywords: [
        "crontab guru",
        "cron expression explainer",
        "cron job scheduler",
        "cron syntax"
      ],
    description: "Build and validate cron expressions with an interactive editor. Supports standard 5-field cron format plus optional seconds and year fields. Includes human-readable descriptions (in English) and next-run-time preview. Essential for CI/CD scheduling, backup jobs, and task automation.",
    howToUse: [
      { heading: "Build cron expression", text: "Use the interactive builder to set minute, hour, day, month, and weekday fields." },
      { heading: "Preview human-readable description", text: "The tool shows what the cron means in plain English (e.g., 'At 00:00 every day')." },
      { heading: "Test next run times", text: "See the next 5 scheduled run times based on the current time." },
    ],
    useCases: [
      { title: "CI/CD scheduling", text: "Set up cron jobs for automated builds, tests, and deployments." },
      { title: "Database backups", text: "Schedule daily or weekly database backup scripts using cron expressions." },
      { title: "Maintenance tasks", text: "Schedule log rotation, cache clearing, and cleanup scripts." },
    ],
    faq: [
      { q: "What is the difference between * and */5?", a: "* means every possible value. */5 means every 5th value (every 5 minutes, every 5 hours, etc.)." },
      { q: "Does this support non-standard cron fields?", a: "Yes. You can optionally add a seconds field (6 total) and a year field (7 total), which some systems (Quartz, some CI tools) support." },
      { q: "What is @daily / @weekly?", a: "These are cron 'nicknames' (also called special strings). @daily = 0 0 * * *, @weekly = 0 0 * * 0." },
    ],
    relatedTools: ["regex", "json-formatter", "color-picker"],
  },

  "free-ai-api-finder": {
    title: "Free AI API Finder",
    desc: "Filter 89 free AI API providers by card, phone, protocol and model type",
    icon: "🧭",
    badge: "Directory",
    category: CATEGORIES.dev,
    stars: 4,
    seoTitle: "Free AI API Finder — 89 Free LLM APIs by Card, Protocol & Model",
    seoDesc: "Filter 89 free AI API providers by card, phone, protocol and model type. See real rate limits, quotas, risk flags and verified dates.",
    seoKeywords: [
      "free ai api",
      "free llm api",
      "free ai api no credit card",
      "free anthropic compatible api",
      "openai compatible free api",
      "free ai api directory",
      "compare free llm apis",
      "free vision model api",
    ],
    description: "<p>Find and compare free AI API providers without guessing which ones still work. This directory indexes 89 providers and 504 models from the Awesome Free AI APIs dataset, so you can filter by credit-card requirements, phone verification, signup type, OpenAI or Anthropic compatibility, model type, vision support and context window. Each result shows the published rate limit, quota, verification date and risk flags, helping you judge whether a free tier fits your project before you sign up.</p><p>The dataset is maintained by RitOnchain and licensed CC BY 4.0: Awesome Free AI APIs by @RitOnchain - https://github.com/RitOnchain/awesome-free-ai-apis. Free tiers change without notice; this page is an index and navigation aid, not a service provider. We do not issue keys, proxy requests or guarantee any quota.</p>",
    howToUse: [
      { heading: "Choose your constraints", text: "Set free type, no-card / no-phone / no-account signup, protocol, model type, vision and minimum context. The URL updates as you go, so you can share the exact view." },
      { heading: "Compare the results", text: "Read rate limits, quotas, verification dates and risk badges, then open Details for notes, published URLs and a starter snippet." },
      { heading: "Copy a starter snippet", text: "Copy a cURL, Python or Claude Code template built from the provider's published base URL. Templates contain placeholders only — you supply your own key." },
    ],
    useCases: [
      { title: "Zero-cost prototyping", text: "Find no-card, no-phone free tiers and compare their published quotas before committing to a provider for a side project." },
      { title: "Claude Code configuration", text: "Filter the ten Anthropic-compatible entries, check whether an anthropic_url is published, and copy the environment template." },
      { title: "Model selection", text: "Search the models index by type, vision support and context window to see how many free providers host a given family." },
    ],
    faq: [
      { q: "Are these APIs really free?", a: "Each entry records a published free tier: permanent, renewable credits or a one-time trial. Terms change often, so check the provider's own page and the risk badges before relying on a quota." },
      { q: "How fresh is the data?", a: "The page shows a snapshot verification date and counts. The source is checked daily, but files are only rewritten when content actually changes. A banner appears if the verification date is more than 90 days old." },
      { q: "How do I configure Claude Code with an Anthropic-compatible provider?", a: "Turn on the Anthropic API filter, open a provider's Details, and copy the Claude Code template. When no anthropic_url is published the template falls back to base_url — confirm compatibility with the provider." },
      { q: "What do the flag badges mean?", a: "Limited time and Logs prompts are warnings; Amount unpublished, Models unconfirmed, Base URL unconfirmed, Terms unpublished and Not chat are informational. All flags are shown, never hidden." },
      { q: "Do you provide a free API or issue keys?", a: "No. This is a directory and navigation aid only. We do not operate an API, issue keys, proxy requests or guarantee any provider's quota." },
      { q: "Why do some entries show no quota or context size?", a: "The upstream dataset leaves those fields unpublished or null. They are shown as a dash, and a null context window never matches a minimum-context filter." },
    ],
    relatedTools: ["dev-playground", "json-studio", "curl-to-code", "http-status"],
  },

  "regex": {
    title: "Regex Tester",
    desc: "Test regular expressions online",
    icon: "🔍",
    category: CATEGORIES.dev,
    seoTitle: "Regex Tester Free Online — Test Regular Expressions",
    seoDesc: "Free online regex tester. Test regular expressions with real-time matching, flags support (g/i/m). Highlight matches. No registration required.",
    seoKeywords: [
        "regex tester online free",
        "regular expression tester online",
        "regex test online no signup",
        "regex flags tester online",
        "JavaScript regex tester online",
        "free regex tool browser based",
        "online regex tester free",
        "test regular expression online",
        "regex matcher online free",
        "free online regex tester",
        "regex pattern tester online"
      ],
    description: "Test regular expressions against sample text with real-time matching highlights. Supports JavaScript, Python, and PCRE regex flavors. Features match groups display, replace preview, and common pattern library. Essential for form validation, data extraction, and text processing.",
    howToUse: [
      { heading: "Enter a regex pattern", text: "Type your regular expression pattern (e.g., ^[a-z0-9._%+-]+@[a-z0-9.-]+\\.[a-z]{2,}$)." },
      { heading: "Add test string", text: "Paste or type the text you want to test against." },
      { heading: "View matches", text: "Matching portions are highlighted. Match groups are displayed below." },
      { heading: "Test replace", text: "Optionally enter a replacement string to preview the result of regex replace." },
    ],
    useCases: [
      { title: "Form validation", text: "Test email, phone, and password validation regex patterns before deploying." },
      { title: "Data extraction", text: "Build regex patterns to extract URLs, dates, or structured data from text." },
      { title: "Log analysis", text: "Create regex patterns to parse and filter server log files." },
    ],
    faq: [
      { q: "Which regex flavor is used?", a: "By default, JavaScript regex (ECMAScript). You can switch to Python or PCRE mode for advanced features like lookbehind." },
      { q: "What does the 'g' flag do?", a: "The 'g' (global) flag finds ALL matches, not just the first one." },
      { q: "Why is my regex not matching?", a: "Common issues: forgetting to escape special chars (., *, +), or using greedy quantifiers (*) when you want lazy (*?). Check the flags too." },
    
      { q: "Is the text I test my regex against uploaded?", a: "No. Matching runs in your browser, so the test text stays on your device." },],
    relatedTools: ["json-formatter", "sql-formatter", "text-formatter"],
  },

  "regex-vis": {
    title: "Regex Visualizer",
    desc: "Visual regex editor & AST viewer",
    icon: "🎨",
    category: CATEGORIES.dev,
    stars: 5,
    seoTitle: "Regex Visualizer Free — Online AST Graph",
    seoDesc: "Free regex visualizer online. See AST tree graph, edit regex visually, test matches. Supports JS/Python/PCRE. 100% browser-based.",
    seoKeywords: [
        "regex visualizer online free",
        "regex AST graph online free",
        "regular expression visual editor online",
        "regex tree view online free tool",
        "regex visual tester online free",
        "free regex visualizer browser based",
        "online regex AST viewer free",
        "visual regex builder online free",
        "regex visualizer no signup free",
        "online regular expression visualizer",
        "regex graph generator online free",
        "free online regex visualization tool"
      ],
    description: "Visualize regular expressions as an interactive AST (Abstract Syntax Tree) graph. Edit nodes directly on the graph, test against sample text with real-time highlights. Supports JavaScript, Python, and PCRE regex flavors. Perfect for learning regex, debugging complex patterns, and sharing visual explanations.",
    howToUse: [
      { heading: "① Type or paste a regex", text: "Enter any regular expression in the input box (e.g. /(\\d{3})-\\d{4}/). The AST graph appears instantly as you type. Supported flags: g (global), i (case-insensitive), m (multiline), s (dotall), u (unicode), y (sticky)." },
      { heading: "② Read the AST graph", text: "Each node represents one regex construct: Character (direct match), CharacterClass (brackets [...]), Group (capturing/non-capturing/named), Quantifier (* + ? {n,m}), Assertion (^ $ \\b), and Alternation (|). Hover a node to see its properties; click to select it." },
      { heading: "③ Edit visually (Edit tab)", text: "Select a node on the graph → the Edit tab lights up. You can: insert a node before/after, wrap selection in a group, add a quantifier, change character class type, toggle flags, and more. The regex updates in real-time as you edit." },
      { heading: "④ Test with sample text (Test tab)", text: "Switch to the Test tab, paste your sample text. All matches are highlighted in real-time. Use the flavor dropdown (JS / Python / PCRE) to switch regex engines. The match list shows each capture group's value." },
      { heading: "⑤ Share & export", text: "Click 'Copy permalink' to get a URL with your regex encoded. Share it — opening the link restores the exact graph. Use the Legends tab to learn what each node shape/color means." },
    ],
    useCases: [
      { title: "Learning regex", text: "See how any regex decomposes into an AST. Great for understanding groups, quantifiers, lookahead/lookbehind, and character classes visually instead of guessing from the string." },
      { title: "Debugging complex patterns", text: "When a regex matches unexpectedly, paste it in and inspect the graph. Each node is selectable — you can pinpoint exactly which group or quantifier is causing the issue." },
      { title: "Writing regex by visual editing", text: "Don't want to write the regex string by hand? Build it visually: add nodes, group them, add quantifiers — the regex updates automatically as you edit the graph." },
      { title: "Teaching & documentation", text: "Generate AST screenshots to include in blog posts, docs, or Stack Overflow answers. A picture of the AST is worth 1000 words of regex explanation." },
      { title: "Cross-flavor testing", text: "Test the same regex under JS, Python, and PCRE flavors. See how behavior differs (e.g. lookbehind support, Unicode handling)." },
    ],
    faq: [
      { q: "What is an AST in regex?", a: "AST stands for Abstract Syntax Tree. It is a tree representation of your regex pattern. Each node is a construct: Group, Quantifier, CharacterClass, Assertion, etc. The tree structure shows how they nest — which is much clearer than reading the raw string." },
      { q: "Can I edit the regex visually without writing the string?", a: "Yes! Select a node in the graph and use the Edit tab to modify that specific construct (add quantifier, change group type, insert characters, etc.). The regex string updates automatically as you edit." },
      { q: "Which regex flavors are supported?", a: "JavaScript (ECMAScript), Python, and PCRE. Switch flavors using the dropdown in the Test tab. Note: not all syntax is supported in all flavors — the tool will warn you." },
      { q: "What do the node colors/shapes mean?", a: "See the Legends tab (📖 icon) for a full legend: blue = character/class, green = group, orange = quantifier, purple = assertion, gray = alternation. The legend is always one click away." },
      { q: "How do I share my regex with someone else?", a: "Click 'Copy permalink' in the top-right. The URL encodes your regex and flags. Send it — when they open it, the exact same graph and test text load automatically." },
      { q: "Why does my regex look different in the graph vs. what I typed?", a: "The parser normalizes your regex: redundant groups are simplified, character classes are expanded for clarity, and implicit concatenations become explicit nodes. This is intentional — it helps you see the true structure." },
    
      { q: "Does visualising a regex upload my pattern or test text?", a: "No. Both stay in your browser — parsing and matching are done locally." },],
    relatedTools: ["regex", "json-formatter", "color-picker"],
  },

  "mermaid": {
    title: "Mermaid Chart",
    desc: "Online flowchart diagrams",
    icon: "📈",
    category: CATEGORIES.dev,
    seoTitle: "Mermaid Chart Free — Online Diagram Maker",
    seoDesc: "Free Mermaid diagram maker online. Create flowcharts, sequence diagrams, Gantt charts. Live preview, export SVG/PNG. 100% browser-based.",
    seoKeywords: [
    "Mermaid diagram maker online free",
    "flowchart maker online free",
    "sequence diagram tool online free",
    "Gantt chart online free tool",
    "Mermaid chart export SVG online",
    "Mermaid live preview online free",
    "free Mermaid tool browser based",
    "create Mermaid diagram online",
    "Mermaid diagram generator free",
    "online Mermaid editor free",
    "draw flowchart online free"
  ],
    description: "Create flowcharts, sequence diagrams, Gantt charts, and more using Mermaid syntax. Live preview updates as you type. Export to SVG or PNG. Perfect for documentation, architecture diagrams, and process flows. No account required.",
    howToUse: [
      { heading: "Write Mermaid syntax", text: "Type Mermaid diagram code in the editor (e.g., graph TD; A-->B;)." },
      { heading: "Preview live", text: "The diagram updates in real-time as you type. Errors are highlighted." },
      { heading: "Export", text: "Download as SVG (vector) or PNG (raster) for use in documents and presentations." },
    ],
    useCases: [
      { title: "Documentation diagrams", text: "Add flowcharts and sequence diagrams to Markdown documentation (GitHub supports Mermaid!)." },
      { title: "Architecture visualization", text: "Diagram system architecture, API flows, and database relationships." },
      { title: "Project planning", text: "Create Gantt charts for project timelines and milestone tracking." },
    ],
    faq: [
      { q: "Does GitHub support Mermaid?", a: "Yes! GitHub Flavored Markdown supports Mermaid diagrams. You can paste Mermaid code directly into .md files." },
      { q: "What diagram types are supported?", a: "Flowchart, sequence diagram, class diagram, Gantt, pie chart, gitgraph, and more." },
      { q: "Can I collaborate with others?", a: "Share the Mermaid code. Others can paste it into their own Mermaid editor to view and edit." },
    ],
    relatedTools: ["svg-editor", "color-picker", "lorem-ipsum"],
  },

  "svg-editor": {
    title: "SVG Editor",
    desc: "Online SVG editor",
    icon: "✏️",
    category: CATEGORIES.dev,
    seoTitle: "SVG Editor Free — Online SVG Code Editor",
    seoDesc: "Free SVG editor online. Edit SVG code with live preview, syntax highlighting, layer management. Export SVG/PNG. 100% browser-based.",
    seoKeywords: [
        "svg editor online free",
        "edit svg file online free",
        "svg viewer and editor online",
        "create svg online free tool",
        "svg path editor online free",
        "change svg color online free",
        "svg optimizer online free",
        "convert svg to png free online",
        "svg code editor browser based",
        "free svg editor no signup"
      ],
    description: "Edit SVG files with a code editor and live preview. Supports layer management, element inspection, and export to PNG/SVG. Features syntax highlighting, auto-complete for SVG attributes, and a built-in element picker. 100% browser-based.",
    howToUse: [
      { heading: "Open or paste SVG", text: "Paste SVG code into the code editor, or drag and drop an .svg file." },
      { heading: "Edit with live preview", text: "Edit the SVG code. The preview panel updates in real-time." },
      { heading: "Export", text: "Download as SVG or export to PNG at custom resolution." },
    ],
    useCases: [
      { title: "Icon editing", text: "Tweak SVG icons from icon libraries to match your brand colors and stroke widths." },
      { title: "Data visualization", text: "Create custom SVG charts and diagrams for reports and dashboards." },
      { title: "Web graphics", text: "Optimize SVGs for web use by removing editor metadata and simplifying paths." },
    ],
    faq: [
      { q: "Is this a vector graphics editor like Illustrator?", a: "It is code-based. You edit the SVG XML directly. For drag-and-drop vector editing, use a desktop tool. This is best for developers who prefer code." },
      { q: "Can I import from Figma/Sketch?", a: "Export as SVG from Figma/Sketch, then paste the SVG code here for cleanup and optimization." },
      { q: "Does it minify SVG output?", a: "Yes. You can choose pretty-printed (readable) or minified (smaller file size) SVG output." },
      // 🔴 对应 GSC 实测词：svg file editor 2@P40、svg editor 1@P40、edit svg 1@P47、
      // svg manipulation 17@P92.1。这些词此前只存在于 seoKeywords（Google 忽略），
      // FAQ 让「free / edit svg file online」意图进可索引正文。事实与页面既有定位一致
      // （code-based、browser-based、免费），无新技术声明。
      { q: "Can I edit an SVG file online for free?", a: "Yes. Paste your SVG code or drop an .svg file, edit it with live preview and syntax highlighting, then export SVG or PNG — free, no signup, and 100% in your browser. For drag-and-drop vector drawing rather than code editing, a desktop tool is the better fit." },
    ],
    relatedTools: ["mermaid", "png-to-svg", "image-color-palette"],
  },

  // ==================== Generators ====================
  "qrcode": {
    title: "QR Code Generator",
    desc: "Custom styled QR code generator",
    icon: "🔳",
    badge: "Hot",
    category: CATEGORIES.generator,
    seoTitle: "QR Code Generator Free — Custom QR Codes Online",
    seoDesc: "Free QR code generator online. Custom colors, logo upload, high error correction. Download PNG/SVG. No signup required.",
    seoKeywords: [
        "qr code generator online free",
        "free qr code maker no signup",
        "generate qr code from url free",
        "qr code generator with logo free",
        "custom qr code color online free",
        "wifi qr code generator free",
        "vcard qr code generator online",
        "qr code png download free",
        "high resolution qr code generator free",
        "qr code generator browser based"
      ],
    description: "Generate high-quality QR codes with custom colors, sizes, and embedded logos. Perfect for linking to websites, Wi-Fi credentials, contact cards (vCard), and more. All generation happens in your browser — no data leaves your device.",
    howToUse: [
      { heading: "Enter content", text: "Type or paste the URL, text, Wi-Fi info, or contact details you want to encode." },
      { heading: "Customize style", text: "Pick foreground/background colors, size (px), margin, and error correction level." },
      { heading: "Add a logo (optional)", text: "Upload a small logo image to embed at the center of the QR code." },
      { heading: "Generate & download", text: "Click Generate. Preview the result and download as PNG or SVG." },
    ],
    useCases: [
      { title: "Website links", text: "Print QR codes on business cards, flyers, or posters to drive mobile traffic." },
      { title: "Wi-Fi sharing", text: "Encode your Wi-Fi SSID and password — guests scan to connect instantly, no typing needed." },
      { title: "Contact sharing", text: "Generate a vCard QR code and add it to your email signature or resume." },
    ],
    faq: [
      { q: "Is there a scan limit?", a: "No. A QR code is static data — it works forever and can be scanned unlimited times." },
      { q: "Can I add my company logo?", a: "Yes! Upload a small square logo (PNG or JPG). It will be centered inside the QR code. Make sure error correction is set to Medium or High so the logo doesn't break scanning." },
      { q: "What size should I use?", a: "For print, 300×300 px or larger is recommended. For screen display, 200×200 px is sufficient. Always test scanning with your target device before mass printing." },
      { q: "Is this a free QR code generator with no signup (kostenlos)?", a: "Yes — completely free (kostenlos in German) and no registration required. Everything runs in your browser, so no data leaves your device." },
    ],
    guideSlug: "qrcode-generator",
    relatedTools: ["barcode", "base64", "url-encode"],
  },

  "lorem-ipsum": {
    title: "Lorem Ipsum",
    desc: "Random text generator",
    icon: "📃",
    category: CATEGORIES.generator,
    seoTitle: "Lorem Ipsum Generator Free — Placeholder Text Online",
    seoDesc: "Free Lorem Ipsum generator online. Generate placeholder text for design mockups, UI layouts. Custom paragraphs, sentences. 100% browser-based.",
    seoKeywords: [
        "Lorem Ipsum generator free online",
        "placeholder text online free",
        "Lorem Ipsum online tool free",
        "dummy text generator online",
        "design mockup text online free",
        "Lorem Ipsum no signup free",
        "free Lorem Ipsum tool browser",
        "generate Lorem Ipsum online",
        "placeholder text generator free",
        "Lorem Ipsum text online free",
        "online Lorem Ipsum generator"
      ],
    description: "Generate Lorem Ipsum placeholder text for design mockups, documentation, and UI layouts. Customize paragraph count, sentence length, and starting paragraph. Also supports custom text seed for reproducible output. 100% client-side.",
    howToUse: [
      { heading: "Set parameters", text: "Choose number of paragraphs, sentences per paragraph, and words per sentence." },
      { heading: "Generate", text: "Click Generate. Lorem Ipsum text appears instantly." },
      { heading: "Copy or download", text: "Copy to clipboard or download as a .txt file." },
    ],
    useCases: [
      { title: "Design mockups", text: "Fill UI layouts with realistic-looking placeholder text during the design phase." },
      { title: "Documentation examples", text: "Use Lorem Ipsum in code documentation and README examples." },
      { title: "Typesetting tests", text: "Test font rendering, line height, and paragraph spacing with multi-paragraph text." },
    ],
    faq: [
      { q: "What is Lorem Ipsum?", a: "A truncated passage from Cicero's 'De finibus bonorum et malorum' (45 BC). It has been the standard placeholder text since the 1500s." },
      { q: "Can I use custom seed text?", a: "Yes. You can provide custom starting text to generate reproducible placeholder content." },
      { q: "Is there a word count limit?", a: "You can generate up to ~50 paragraphs at once. For more, generate in batches." },
    ],
    relatedTools: ["random-string", "ascii-art", "case-converter"],
  },

  "random-string": {
    title: "Random String",
    desc: "Generate random strings",
    icon: "🎲",
    category: CATEGORIES.generator,
    seoTitle: "Random String Generator Free — Secure Random Strings",
    seoDesc: "Free random string generator online. Cryptographically secure, customizable length & character set. Generate passwords, API keys, tokens. 100% browser-based.",
    seoKeywords: [
        "random string generator online free",
        "generate random password online free",
        "random alphanumeric string generator",
        "random hex generator online free",
        "random string with custom length online",
        "secure random string generator free",
        "random string no signup free tool",
        "bulk random strings generator online",
        "random id generator online free",
        "random string generator browser based"
      ],
    description: "Generate cryptographically secure random strings for passwords, API keys, tokens, and test data. Customize length, character set (uppercase, lowercase, digits, symbols), and quantity. Uses the browser's Crypto.getRandomValues() API for true randomness.",
    howToUse: [
      { heading: "Set length and count", text: "Choose the string length and how many strings to generate." },
      { heading: "Choose character set", text: "Toggle uppercase, lowercase, digits, and symbols on/off." },
      { heading: "Generate", text: "Click Generate. Copy individual strings or all at once." },
    ],
    useCases: [
      { title: "API key generation", text: "Generate secure random API keys and secrets for your applications." },
      { title: "Test data", text: "Generate random strings for database seeding and automated testing." },
      { title: "Password inspiration", text: "Generate a strong random password as a starting point, then customize." },
    ],
    faq: [
      { q: "Is this cryptographically secure?", a: "Yes. We use the browser's Crypto.getRandomValues() API, which is suitable for security-sensitive random generation." },
      { q: "Can I generate a UUID instead?", a: "Use the UUID Generator tool for RFC-4122 compliant UUIDs (v4)." },
      { q: "What is the maximum length?", a: "Up to 512 characters per string. Generate up to 100 strings at once." },
    ],
    relatedTools: ["uuid", "base64", "bcrypt"],
  },

  "random-group": {
    title: "Random Group",
    desc: "Split list into random groups",
    icon: "🎲",
    category: CATEGORIES.generator,
    seoTitle: "Random Group Generator Free — Split List Into Groups",
    seoDesc: "Free random group generator online. Split names or items into random groups. Team assignments, tournament brackets. Fair & reproducible with seed.",
    seoKeywords: ["random group generator free", "split list into random groups", "team assignment tool", "random group maker online", "tournament bracket generator", "Craftisle generator"],
    description: "Split a list of names or items into random groups of equal (or custom) size. Perfect for team assignments, tournament brackets, classroom activities, and randomly assigning reviewers. Fair, reproducible (with seed), and 100% browser-based.",
    howToUse: [
      { heading: "Enter your list", text: "Paste a list of names or items (one per line or comma-separated)." },
      { heading: "Set group size or count", text: "Choose number of groups, or group size (items per group)." },
      { heading: "Shuffle and assign", text: "Click Shuffle. Groups are displayed with members assigned randomly." },
      { heading: "Copy results", text: "Copy the group assignments or download as a text file." },
    ],
    useCases: [
      { title: "Team assignments", text: "Randomly assign team members to projects or study groups." },
      { title: "Tournament brackets", text: "Randomly assign players or teams to bracket positions." },
      { title: "Classroom activities", text: "Split students into random pairs or small groups for collaborative work." },
    ],
    faq: [
      { q: "Is the shuffle truly random?", a: "Yes. We use Fisher-Yates shuffle with Crypto.getRandomValues() for cryptographic-quality randomness." },
      { q: "Can I reproduce the same grouping?", a: "Yes. Set a seed value. The same seed always produces the same grouping." },
      { q: "What if the list doesn't divide evenly?", a: "Some groups will have 1 more item than others. The tool distributes the remainder as evenly as possible." },
    ],
    relatedTools: ["random-string", "coin-flip", "wheel"],
  },

  "uuid": {
    title: "UUID Generator",
    desc: "Generate UUID/GUID",
    icon: "🆔",
    category: CATEGORIES.generator,
    seoTitle: "UUID Generator Free — Online Tool",
    seoDesc: "Free uuid generator online tool. Generate UUID/GUID 100% browser-based, no signup required.",
    seoKeywords: [
        "uuid generator online free",
        "generate uuid v4 online free",
        "uuid v4 generator no signup",
        "guid generator online free tool",
        "bulk uuid generator online free",
        "random uuid generator browser based",
        "uuid v1 v4 v5 generator online",
        "free uuid generator for developers",
        "generate multiple uuids online free",
        "uuid generator with hyphens free"
      ],
    description: "Generate RFC-4122 compliant UUIDs (v4, random) in bulk. Features multiple output formats (with/without hyphens, uppercase/lowercase), and batch generation (up to 100 at once). Uses cryptographic randomness. Essential for database primary keys, distributed system IDs, and API resource identifiers.",
    howToUse: [
      { heading: "Choose UUID version", text: "Select UUID v4 (random) — the most commonly used version." },
      { heading: "Set batch size", text: "Choose how many UUIDs to generate (1-100)." },
      { heading: "Choose format", text: "Toggle hyphens on/off, and uppercase/lowercase hex digits." },
      { heading: "Generate and copy", text: "Click Generate. Copy individual UUIDs or all at once." },
    ],
    useCases: [
      { title: "Database primary keys", text: "Generate unique IDs for distributed databases where auto-increment is not feasible." },
      { title: "API resource IDs", text: "Assign unique identifiers to API resources (users, orders, products) in microservices." },
      { title: "Test data generation", text: "Generate unique IDs for test fixtures and mock data." },
    ],
    faq: [
      { q: "What is the collision probability of UUID v4?", a: "Extremely low. With 122 random bits, you need to generate 2^61 UUIDs before a collision becomes likely. Practically zero for most applications." },
      { q: "Should I use UUID v4 or v7?", a: "v4 is random (no time info). v7 includes a timestamp, making it sortable by creation time. v7 is better for database indexing." },
      { q: "Is this compliant with RFC 4122?", a: "Yes. UUIDs generated follow RFC 4122 v4 format: xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx where y is 8, 9, a, or b." },
    ],
    guideSlug: "uuid-generator",
    relatedTools: ["random-string", "base64", "hash"],
  },

  "nanoid-generator": {
    title: "Nano ID Generator",
    desc: "Generate URL-safe unique IDs",
    icon: "🔑",
    category: CATEGORIES.generator,
    seoTitle: "Nano ID Generator Free — Online Tool",
    seoDesc: "Free Nano ID generator online. Create compact, URL-safe unique IDs with custom length and alphabet. 100% browser-based, no signup.",
    seoKeywords: [
        "nanoid generator online free",
        "generate nanoid online free",
        "url safe id generator online",
        "nanoid generator no signup free",
        "free nanoid generator browser",
        "short unique id generator online",
        "nanoid vs uuid online free",
        "custom alphabet id generator free"
      ],
    description: "Generate compact, URL-safe unique identifiers with a configurable length, count, and alphabet. Ideal for database keys, filenames, and API tokens.",
    howToUse: [
      { heading: "Set length", text: "Choose how many characters each ID should have (1-64)." },
      { heading: "Set count", text: "Choose how many IDs to generate at once (1-100)." },
      { heading: "Customize alphabet", text: "Optionally change the character set used for generation." },
      { heading: "Generate and copy", text: "Click Generate, then copy individual IDs or all at once." },
    ],
    useCases: [
      { title: "Database keys", text: "Create short, collision-resistant primary keys for distributed systems." },
      { title: "Filenames", text: "Generate safe, URL-friendly names for uploaded files." },
      { title: "API tokens", text: "Produce opaque, non-sequential identifiers for resources." },
    ],
    faq: [
      { q: "Is Nano ID secure?", a: "Yes. It uses cryptographically strong randomness and a non-sequential alphabet, so IDs cannot be guessed or enumerated." },
      { q: "Nano ID vs UUID?", a: "Nano IDs are shorter and URL-safe by default. UUIDs are longer and standardized (RFC 4122). Pick Nano ID when compactness matters." },
      { q: "Does my input leave the browser?", a: "No. All IDs are generated locally in your browser and never uploaded." },
    ],
    relatedTools: ["uuid", "random-string", "ulid-generator"],
  },

  "ulid-generator": {
    title: "ULID Generator",
    desc: "Generate sortable time-based IDs",
    icon: "⏱️",
    category: CATEGORIES.generator,
    seoTitle: "ULID Generator Free — Online Tool",
    seoDesc: "Free ULID generator online. Create sortable, time-based 26-char IDs. 100% browser-based, no signup, nothing uploaded.",
    seoKeywords: [
        "ulid generator online free",
        "generate ulid online free",
        "sortable id generator online",
        "ulid generator no signup free",
        "free ulid generator browser",
        "time based id generator online",
        "ulid vs uuid online free",
        "lexicographically sortable id free"
      ],
    description: "Generate ULIDs (Universally Unique Lexicographically Sortable Identifiers). Each 26-character ID embeds the creation timestamp, so IDs sort naturally by time.",
    howToUse: [
      { heading: "Set count", text: "Choose how many ULIDs to generate (1-100)." },
      { heading: "Generate", text: "Click Generate to create time-ordered identifiers." },
      { heading: "Copy", text: "Copy individual IDs or all at once." },
    ],
    useCases: [
      { title: "Database primary keys", text: "Sortable IDs avoid index fragmentation that random UUIDs cause." },
      { title: "Event logs", text: "Time-ordered IDs make chronological ordering trivial." },
      { title: "Distributed systems", text: "Unique across nodes without a central coordinator." },
    ],
    faq: [
      { q: "Why use ULID instead of UUID?", a: "ULIDs are sortable by creation time, which keeps database indexes efficient. UUID v4 is random and unsorted." },
      { q: "What is the format?", a: "26 characters: 10 for the millisecond timestamp and 16 random Crockford base32 chars." },
      { q: "Is generation local?", a: "Yes. ULIDs are created in your browser; nothing is sent to a server." },
    ],
    relatedTools: ["uuid", "nanoid-generator", "random-string"],
  },

  "image-to-pixel": {
    title: "Pixel Art Generator",
    desc: "Convert images to pixel style",
    icon: "🟧",
    category: CATEGORIES.generator,
    seoTitle: "Pixel Art Generator Free — Convert Image to Pixel Art",
    seoDesc: "Free pixel art generator online. Convert images to retro pixel art style. Customize pixel size, color palette, dithering. Download PNG. 100% browser-based.",
    seoKeywords: [
        "image to pixel art online free",
        "pixelate image online free tool",
        "convert image to pixels online free",
        "pixel art generator online free",
        "free image pixelator browser based",
        "online image to pixel art converter",
        "pixelate photo online free tool",
        "image pixel effect online free",
        "free online pixel art maker",
        "convert photo to pixel art online",
        "pixel image generator online free",
        "online image pixel editor free tool"
      ],
    description: "Convert any image into pixel art style with customizable pixel size, color palette reduction, and dithering options. Create retro-style graphics, game sprites, and social media avatars. Download as PNG with transparent background support.",
    howToUse: [
      { heading: "Upload an image", text: "Drag and drop an image or click to browse." },
      { heading: "Adjust pixel size", text: "Set pixel block size. Larger = more pixelated, smaller = closer to original." },
      { heading: "Reduce colors (optional)", text: "Limit the color palette to 8, 16, 32, or 64 colors for authentic retro look." },
      { heading: "Download result", text: "Preview the pixel art and download as PNG." },
    ],
    useCases: [
      { title: "Game sprites", text: "Convert character art to pixel art style for retro games (Phaser, Unity, RPG Maker)." },
      { title: "Social media avatars", text: "Create pixel-art profile pictures from photos for a retro aesthetic." },
      { title: "NFT / crypto art", text: "Generate pixel art for blockchain-based art projects." },
    ],
    faq: [
      { q: "What pixel size should I use?", a: "For 32×32 or 64×64 output (classic sprite size), use pixel size 8-16 for a 256×256 input. Experiment to find the look you like." },
      { q: "Can I control the color palette?", a: "Yes. You can limit to 8, 16, 32, or 64 colors. Fewer colors = more authentic retro look." },
      { q: "Is my image data private?", a: "Yes. All processing happens in your browser using Canvas API." },
    ],
    relatedTools: ["image-color-palette", "ascii-art", "qrcode", "image-to-ascii-art"],
  },

  // ==================== Text Tools ====================
  "text-translator": {
    title: "Text Translator",
    desc: "Translate between 30+ languages instantly",
    icon: "\u{1F4AB}",
    category: CATEGORIES.text,
    seoTitle: "Free Online Text Translator — 30+ Languages",
    seoDesc: "Translate text between 30+ languages with auto-detect, real-time results, text-to-speech and copy. Free, no signup, no upload.",
    seoKeywords: ['free online translator', 'text translator online', 'translate english chinese', 'auto language detection', 'text to speech translation', 'Craftisle translator'],
    description: "Translate text instantly between 30+ languages including English, Chinese (Simplified & Traditional), Japanese, Korean, French, German, Spanish, Portuguese, Russian, Arabic, Thai, Vietnamese, Italian, Dutch, Polish, Turkish, Hindi, Indonesian and more. Features auto-detection of the source language, real-time translation as you type, browser-based text-to-speech for pronunciation, and one-click copy. All translation is powered by MyMemory API with no data stored on our servers.",
    howToUse: [
      { heading: "Select languages", text: "Choose your source language or leave it on auto-detect. Pick your target language from 30+ options." },
      { heading: "Enter your text", text: "Type or paste text into the left panel. Enable Auto for instant results, or press Ctrl+Enter / click Translate." },
      { heading: "Copy or listen", text: "Use the copy button to save the result, or click the speaker icon to hear pronunciation." },
    ],
    useCases: [
      { title: "Learning a new language", text: "Translate words and sentences while studying, then use TTS to hear correct pronunciation." },
      { title: "Reading foreign content", text: "Quickly translate articles, emails, or documents from any supported language." },
      { title: "Cross-border communication", text: "Compose messages in another language for international clients, friends, or colleagues." },
    ],
    faq: [
      { q: "How many languages are supported?", a: "Over 30 languages including English, Chinese, Japanese, Korean, French, German, Spanish, Russian, Arabic, and more." },
      { q: "Is my data private?", a: "Yes. Your text is sent directly to the translation API and is never stored on our servers." },
      { q: "Can it detect the source language automatically?", a: "Yes. Set the source language to 'Detect Language' and the tool will identify the input language automatically." },
      { q: "Does it work offline?", a: "No, this tool requires an internet connection to call the translation API." },
    ],
    relatedTools: ["case-converter", "text-formatter", "unicode"],
  },

  "case-converter": {
    title: "Case Converter",
    desc: "Convert between naming conventions",
    icon: "Aa",
    category: CATEGORIES.text,
    seoTitle: "Case Converter Free — Online Tool",
    seoDesc: "Free case converter online tool. Convert between naming conventions 100% browser-based, no signup required.",
    seoKeywords: [
        "case converter online free tool",
        "text case converter online free",
        "camelCase to snake_case online",
        "uppercase lowercase converter online",
        "free case converter browser based",
        "online text case converter free",
        "convert text case online free tool",
        "string case converter online free",
        "free online case conversion tool",
        "title case converter online free",
        "sentence case converter online free",
        "online case formatter free tool"
      ],
    description: "Instantly convert text between camelCase, snake_case, PascalCase, kebab-case, CONSTANT_CASE, and more. Essential for developers working across different naming conventions in JavaScript, Python, Rust, and SQL.",
    howToUse: [
      { heading: "Paste your text", text: "Enter or paste the text you want to convert." },
      { heading: "Choose target format", text: "Select the naming convention you want to convert to." },
      { heading: "Copy the result", text: "All converted formats appear simultaneously. Copy the one you need." },
    ],
    useCases: [
      { title: "Cross-language development", text: "Convert variable names when moving code between JavaScript (camelCase) and Python (snake_case)." },
      { title: "Database column naming", text: "Convert between snake_case (SQL) and camelCase (JSON API responses)." },
      { title: "CSS class naming", text: "Convert between kebab-case (CSS classes) and camelCase (React/JSX style props)." },
    ],
    faq: [
      { q: "What is the difference between PascalCase and camelCase?", a: "PascalCase starts with a capital letter (UsedForClassNames). camelCase starts with lowercase (usedForVariables)." },
      { q: "Can I convert an entire code file?", a: "This tool converts individual strings. For bulk file refactoring, use your IDE's rename symbol feature." },
      { q: "Does it handle acronyms correctly?", a: "The tool follows common conventions: URL becomes Url in PascalCase, but you can manually adjust if your style guide differs." },
    ],
    relatedTools: ["text-formatter", "regex", "unicode"],
  },

  "text-formatter": {
    title: "Text Formatter",
    desc: "Text processing and formatting",
    icon: "📄",
    category: CATEGORIES.text,
    seoTitle: "Text Formatter Free — Process & Format Text Online",
    seoDesc: "Free text formatter online. Word count, sort lines, remove duplicates, whitespace cleanup. 20+ text operations. 100% browser-based, no signup.",
    seoKeywords: [
        "text formatter online free tool",
        "format text online free tool",
        "text beautifier online free tool",
        "clean text formatting online free",
        "free text formatter browser based",
        "online text formatter free tool",
        "format plain text online free",
        "text indentation fixer online free",
        "free online text formatting tool",
        "normalize text formatting online free",
        "text cleaner online free tool",
        "online text beautifier free tool"
      ],
    description: "Format and transform text with 20+ operations: word count, character count, line sorting, deduplication, whitespace cleanup, find-and-replace, and more. Essential for writers, editors, and developers cleaning up text data.",
    howToUse: [
      { heading: "Paste your text", text: "Type or paste the text you want to process." },
      { heading: "Choose an operation", text: "Select from: word count, sort lines, remove duplicates, trim whitespace, etc." },
      { heading: "Apply and copy", text: "Click Apply. The transformed text appears. Copy or download." },
    ],
    useCases: [
      { title: "Content editing", text: "Clean up copied text: remove extra line breaks, normalize whitespace, fix encoding issues." },
      { title: "Data preparation", text: "Deduplicate and sort lists of emails, URLs, or product SKUs." },
      { title: "Code cleanup", text: "Remove trailing whitespace and normalize line endings in source code." },
    ],
    faq: [
      { q: "Is there a character limit?", a: "Limited by browser memory. For very large texts (100K+ words), process in sections." },
      { q: "Does it support regex find-and-replace?", a: "Yes. The find-and-replace operation supports regular expressions for power users." },
      { q: "Is my text data private?", a: "Yes. All processing happens in your browser." },
    ],
    relatedTools: ["case-converter", "regex", "unicode", "email-validator"],
  },

  "diff": {
    title: "Text Diff",
    desc: "Compare two texts for differences",
    icon: "🔄",
    category: CATEGORIES.text,
    seoTitle: "Text Diff Free — Online Categories.Text Tool",
    seoDesc: "Free text diff online tool. Compare two texts for differences 100% browser-based, no signup required.",
    seoKeywords: [
        "diff tool online free",
        "text diff comparator online free",
        "compare text online free tool",
        "file diff viewer online free",
        "free diff tool browser based",
        "online text comparison free tool",
        "diff two files online free",
        "text difference checker online free",
        "free online diff comparator tool",
        "compare code online free diff tool",
        "diff checker online free no signup",
        "online file diff tool free browser"
      ],
    description: "Compare two texts side-by-side and highlight differences with color-coding. Supports word-level and character-level diff, inline and side-by-side views, and diff export. Essential for code reviews, document version comparison, and debugging configuration changes.",
    howToUse: [
      { heading: "Paste original text", text: "Type or paste the original text in the left panel." },
      { heading: "Paste modified text", text: "Type or paste the modified text in the right panel." },
      { heading: "View differences", text: "Differences are highlighted. Choose side-by-side or inline view." },
      { heading: "Export diff", text: "Download the diff as a patch file or copy the diff summary." },
    ],
    useCases: [
      { title: "Code reviews", text: "Compare code versions before and after changes to understand exactly what was modified." },
      { title: "Config file comparison", text: "Diff production vs. staging config files to catch missing settings." },
      { title: "Document versioning", text: "Compare draft versions of contracts, articles, or specifications." },
    ],
    faq: [
      { q: "What diff algorithm is used?", a: "Myers' diff algorithm (the same one used by Git). It produces the minimal edit distance." },
      { q: "Can I ignore whitespace changes?", a: "Yes. Toggle 'Ignore whitespace' to focus on meaningful code changes." },
      { q: "Can I merge differences?", a: "This tool shows differences. For merging, use a dedicated merge tool or Git merge." },
    
      { q: "Are the documents I compare uploaded?", a: "No. The comparison runs in your browser, so both versions stay on your machine — useful when comparing proprietary code." },],
    guideSlug: "diff-checker",
    relatedTools: ["text-formatter", "regex", "json-formatter"],
  },

  "unicode": {
    title: "Unicode Tool",
    desc: "Unicode character utilities",
    icon: "🔣",
    category: CATEGORIES.text,
    seoTitle: "Unicode Tool Free — Online Categories.Text Tool",
    seoDesc: "Free unicode tool online tool. Unicode character utilities 100% browser-based, no signup required.",
    seoKeywords: [
        "unicode text converter online free",
        "unicode to text online free tool",
        "unicode character inspector online",
        "free unicode tool browser based",
        "online unicode converter free tool",
        "unicode codepoint viewer online free",
        "convert unicode to text online free",
        "unicode text analyzer online free tool",
        "free online unicode character tool",
        "unicode string converter online free",
        "view unicode characters online free",
        "online unicode text converter free tool"
      ],
    description: "Explore, search, and convert Unicode characters. Look up character names, code points, and categories. Convert between Unicode escape formats (\\uXXXX, &#xXXXX;, U+XXXX). Essential for internationalization (i18n) work and debugging mojibake (encoding corruption).",
    howToUse: [
      { heading: "Search or paste a character", text: "Type a character, search by name, or paste a Unicode escape sequence." },
      { heading: "View character details", text: "See code point, UTF-8/UTF-16 bytes, character category, and bidirectional type." },
      { heading: "Convert format", text: "Convert between \\uXXXX, &#xXXXX;, U+XXXX, and raw character formats." },
    ],
    useCases: [
      { title: "i18n debugging", text: "Identify why a specific Unicode character is not rendering correctly in your app." },
      { title: "Encoding corruption fix", text: "Debug mojibake (garbled text from encoding mismatch) by inspecting the actual code points." },
      { title: "Font testing", text: "Find which Unicode block a character belongs to and test if your font supports it." },
    ],
    faq: [
      { q: "What is the difference between UTF-8 and UTF-16?", a: "UTF-8 uses 1-4 bytes per character and is backward-compatible with ASCII. UTF-16 uses 2 or 4 bytes. UTF-8 is preferred for web and JSON." },
      { q: "Why does my emoji show as a box (□)?", a: "The font being used doesn't have a glyph for that emoji. Use a font that supports the Emoji Unicode block (Noto Color Emoji, Apple Color Emoji, etc.)." },
      { q: "What is the maximum Unicode code point?", a: "U+10FFFF (1,114,111 code points). The Basic Multilingual Plane (BMP) covers U+0000 to U+FFFF." },
    ],
    relatedTools: ["text-formatter", "case-converter", "base64"],
  },

  // ==================== Text Tools (omni-tools port) ====================
  "string-reverse": {
    title: "Reverse Text",
    desc: "Reverse text or each line independently",
    icon: "🔄",
    category: CATEGORIES.text,
    stars: 4,
    seoTitle: "Reverse Text Free — Online Tool",
    seoDesc: "Free reverse text online tool. Reverse strings or each line independently. Client-side processing, no upload.",
    seoKeywords: ["reverse text online free", "reverse each line online", "string reverse tool free", "text reverser online"],
    description: "Reverse text strings or process each line independently. Options to remove empty lines and trim whitespace. Useful for debugging encoded strings, creating mirrored text effects, and data transformation.",
    howToUse: [
      { heading: "Paste your text", text: "Enter the text you want to reverse in the input box." },
      { heading: "Toggle options", text: "Choose whether to reverse each line independently, remove empty lines, or trim whitespace." },
      { heading: "Reverse", text: "Click Reverse. The result appears instantly." },
    ],
    useCases: [
      { title: "Debugging encoded strings", text: "Reverse a string to check if it contains hidden patterns or encoded data." },
      { title: "Creating text effects", text: "Reverse text for mirrored or artistic effects in designs." },
      { title: "Data transformation", text: "Reverse lines of a data file for specific processing needs." },
    ],
    faq: [
      { q: "Does this modify the original text?", a: "No. The original text remains unchanged in the input box. The reversed result appears separately." },
      { q: "Can I reverse only specific lines?", a: "Use the multi-line mode to reverse each line independently, then manually edit the result." },
    ],
    relatedTools: ["text-formatter", "case-converter", "string-statistic"],
  },

  "string-statistic": {
    title: "Text Statistics",
    desc: "Analyze text statistics: characters, words, lines, sentences",
    icon: "📊",
    category: CATEGORIES.text,
    stars: 4,
    seoTitle: "Text Statistics Free — Online Tool",
    seoDesc: "Free text statistics online tool. Count characters, words, lines, sentences, paragraphs. Client-side processing.",
    seoKeywords: ["text statistics online free", "word count tool free", "character count online", "text analyzer free"],
    description: "Analyze text and get detailed statistics: character count, word count, line count, sentence count, paragraph count, plus optional word and character frequency analysis.",
    howToUse: [
      { heading: "Paste your text", text: "Enter or paste the text you want to analyze in the input box." },
      { heading: "Configure options", text: "Toggle word frequency and/or character frequency display." },
      { heading: "Analyze", text: "Click Analyze. Statistics appear in the result box." },
    ],
    useCases: [
      { title: "Writing & editing", text: "Check word counts for articles, essays, and social media posts against platform limits." },
      { title: "SEO optimization", text: "Verify meta description length (155-160 chars) and title length (50-60 chars)." },
      { title: "Data analysis", text: "Understand text structure and character distribution." },
    ],
    faq: [
      { q: "What counts as a sentence?", a: "Sentences end with . ! ? or ... The delimiters can be customized in options." },
      { q: "Is there a word limit?", a: "No. The tool processes text entirely in your browser, so even long documents work." },
    ],
    guideSlug: "text-counter",
    relatedTools: ["text-formatter", "case-converter", "diff"],
  },

  "slug-generator": {
    title: "Slug Generator",
    desc: "Generate URL-friendly slugs from text",
    icon: "🔗",
    category: CATEGORIES.text,
    stars: 4,
    seoTitle: "Slug Generator Free — Online Tool",
    seoDesc: "Free slug generator online tool. Convert text to URL-friendly slugs. Supports multi-line. Client-side.",
    seoKeywords: ["slug generator online free", "URL slug maker free", "SEO slug generator online", "text to slug free"],
    description: "Convert any text into a URL-friendly slug: lowercase, remove special characters, replace spaces with hyphens. Processes multiple lines at once. Essential for SEO-friendly URLs, blog post slugs, and file naming.",
    howToUse: [
      { heading: "Enter text", text: "Type or paste the text you want to convert to a slug." },
      { heading: "Adjust options", text: "Toggle case sensitivity if you want to preserve uppercase letters." },
      { heading: "Generate", text: "Click Generate Slug. The result appears instantly." },
    ],
    useCases: [
      { title: "Blog post URLs", text: "Generate SEO-friendly slugs for blog post titles automatically." },
      { title: "File naming", text: "Convert document titles to filesystem-safe names." },
      { title: "E-commerce product URLs", text: "Generate clean product page URLs from product names." },
    ],
    faq: [
      { q: "What is a slug?", a: "A slug is a URL-friendly version of a string — lowercase, hyphens instead of spaces, no special characters. Example: 'My Blog Post!' becomes 'my-blog-post'." },
      { q: "Does this handle non-English characters?", a: "Yes. Accented characters (é, ü, ñ) are converted to their ASCII equivalents (e, u, n) using Unicode normalization." },
    ],
    relatedTools: ["text-formatter", "case-converter", "url-encode"],
  },

  "rot13": {
    title: "ROT13 Cipher",
    desc: "Apply ROT13 substitution cipher",
    icon: "🔐",
    category: CATEGORIES.text,
    stars: 3,
    seoTitle: "ROT13 Cipher Free — Online Tool",
    seoDesc: "Free ROT13 cipher online tool. Encode or decode text with ROT13 substitution. Client-side processing.",
    seoKeywords: ["ROT13 cipher online free", "ROT13 encoder online", "ROT13 decoder online", "substitution cipher free"],
    description: "Apply the ROT13 cipher — a simple substitution cipher that replaces each letter with the 13th letter after it in the alphabet. ROT13 is its own inverse, so applying it twice restores the original text.",
    howToUse: [
      { heading: "Enter text", text: "Type or paste the text you want to encode/decode." },
      { heading: "Apply ROT13", text: "Click Apply ROT13. Since ROT13 is its own inverse, the same button encodes and decodes." },
    ],
    useCases: [
      { title: "Obscuring text", text: "Lightly obfuscate text in forum posts or code comments (not secure encryption)." },
      { title: "Learning cryptography", text: "Understand how substitution ciphers work as a first step into cryptography." },
      { title: "Puzzle solving", text: "Decode ROT13-encoded puzzles and riddles." },
    ],
    faq: [
      { q: "Is ROT13 secure?", a: "No. ROT13 is not encryption — it's a simple substitution cipher that can be broken instantly. It's only for fun/obfuscation, not security." },
      { q: "Why is ROT13 its own inverse?", a: "Because there are 26 letters in the English alphabet. Rotating by 13 twice gives 26, which wraps around to the original letter." },
    ],
    relatedTools: ["aes-des", "hash", "base64"],
  },

  "string-randomize-case": {
    title: "Randomize Case",
    desc: "Randomly capitalize letters in text",
    icon: "🎲",
    category: CATEGORIES.text,
    stars: 3,
    seoTitle: "Randomize Case Free — Online Tool",
    seoDesc: "Free randomize case online tool. Randomly capitalize letters in text. Fun text effects, client-side.",
    seoKeywords: ["randomize case online free", "random caps generator", "sPoNgEbOb text generator", "fun text effects free"],
    description: "Randomly capitalize or lowercase each letter in your text. Creates playful 'sPoNgEbOb case' effects. Each click produces a different random result.",
    howToUse: [
      { heading: "Enter text", text: "Type or paste the text you want to randomize." },
      { heading: "Randomize", text: "Click Randomize Case. Each letter gets a random case." },
    ],
    useCases: [
      { title: "Social media posts", text: "Create playful, attention-grabbing text for social media captions." },
      { title: "Mocking meme text", text: "Generate 'sPoNgEbOb' style text for memes and jokes." },
      { title: "A/B testing headlines", text: "Generate variations of headlines with different casing for testing." },
    ],
    faq: [
      { q: "Is the result truly random?", a: "Yes, each letter is assigned a random case using JavaScript's Math.random()." },
      { q: "Can I get the same result twice?", a: "Possible but unlikely for long text. Each execution produces a fresh random result." },
    ],
    relatedTools: ["case-converter", "text-formatter", "string-reverse"],
  },

  "quote": {
    title: "Quote Text",
    desc: "Add quotation marks to text lines",
    icon: "❝",
    category: CATEGORIES.text,
    stars: 3,
    seoTitle: "Quote Text Free — Online Tool",
    seoDesc: "Free quote text online tool. Add custom quotation marks to text lines. Supports multi-line processing.",
    seoKeywords: ["quote text online free", "add quotes to text", "text quoting tool free", "CSV quoting tool"],
    description: "Add custom quotation marks to text lines. Supports multi-line processing, empty line handling, and double-quote mode. Useful for formatting code strings, CSV fields, and text data.",
    howToUse: [
      { heading: "Enter text", text: "Type or paste the text lines you want to quote." },
      { heading: "Set quote characters", text: "Customize left and right quote characters (default: double quotes)." },
      { heading: "Apply quotes", text: "Click Apply Quotes. Each line will be wrapped with the specified quotes." },
    ],
    useCases: [
      { title: "CSV field quoting", text: "Add quotes to fields in CSV data for proper parsing." },
      { title: "Code string formatting", text: "Wrap text lines in quotes for use in code (e.g. Python, JavaScript)." },
      { title: "Text data preparation", text: "Prepare text data for import into databases or spreadsheets." },
    ],
    faq: [
      { q: "What is double quote mode?", a: "In double quote mode, existing quoted text is not quoted again. This prevents double-quoting already-quoted lines." },
      { q: "Can I use custom quote characters?", a: "Yes. You can set any character as left/right quote, e.g. « and » for French quotes." },
    ],
    relatedTools: ["text-formatter", "case-converter", "string-reverse"],
  },

  "censor": {
    title: "Text Censor",
    desc: "Censor sensitive words in text",
    icon: "🆘",
    category: CATEGORIES.text,
    stars: 3,
    seoTitle: "Text Censor Free — Online Tool",
    seoDesc: "Free text censor online tool. Replace sensitive words with symbols or placeholder text. Word boundary respected.",
    seoKeywords: ["text censor online free", "word filter tool free", "censor text online", "sensitive word replacement"],
    description: "Censor sensitive or inappropriate words in text by replacing them with symbols or placeholder text. Word boundaries are respected (partial matches are not censored). Supports symbol mode (e.g. ***), word mode (e.g. [censored]), and per-letter symbol repetition.",
    howToUse: [
      { heading: "Enter text", text: "Type or paste the text you want to censor." },
      { heading: "Enter words to censor", text: "List words to censor, one per line." },
      { heading: "Configure options", text: "Choose symbol mode or word mode, set symbol character, enable per-letter repetition." },
      { heading: "Censor", text: "Click Censor. Words will be replaced according to your settings." },
    ],
    useCases: [
      { title: "Content moderation", text: "Censor profanity or sensitive terms in user-generated content." },
      { title: "Data anonymization", text: "Replace personally identifiable information (PII) with placeholders." },
      { title: "Text sanitization", text: "Clean text data before publishing or sharing." },
    ],
    faq: [
      { q: "Are word boundaries respected?", a: "Yes. Only whole words are censored. For example, 'hell' will not match 'hello'. This prevents over-censoring." },
      { q: "What is 'each letter' mode?", a: "In symbol mode, enabling 'each letter' repeats the symbol for each character in the word. E.g. 'bad' → '***' (3 symbols for 3 letters)." },
    
      { q: "Is my text uploaded when I censor it?", a: "No. The word matching runs in your browser, so the text you are redacting stays on your device." },],
    relatedTools: ["text-formatter", "text-replacer", "diff"],
  },

  "palindrome": {
    title: "Palindrome Checker",
    desc: "Check if words are palindromes",
    icon: "🔤",
    category: CATEGORIES.text,
    stars: 3,
    seoTitle: "Palindrome Checker Free — Online Tool",
    seoDesc: "Free palindrome checker online tool. Check if words are palindromes (read same forwards and backwards).",
    seoKeywords: ["palindrome checker online free", "check palindrome text", "palindrome tool free", "word palindrome tester"],
    description: "Check if words are palindromes — words that read the same forwards and backwards (e.g. 'aba', 'racecar'). Results are returned as 'true' or 'false' for each word, joined by the separator.",
    howToUse: [
      { heading: "Enter text", text: "Type or paste the text containing words to check." },
      { heading: "Set separator", text: "Choose how words are separated (space, comma, or custom regex)." },
      { heading: "Check", text: "Click Check Palindrome. Results (true/false) appear in the output." },
    ],
    useCases: [
      { title: "Word games & puzzles", text: "Check candidate words for palindrome property in word games." },
      { title: "Linguistic research", text: "Analyze text corpora for palindromic words." },
      { title: "Coding challenges", text: "Test your palindrome-checking logic against known examples." },
    ],
    faq: [
      { q: "What is a palindrome?", a: "A palindrome is a word, phrase, or sequence that reads the same backwards as forwards. Examples: 'level', 'madam', 'racecar'. This tool checks individual words, not phrases." },
      { q: "Does case matter?", a: "No. The check is case-insensitive. 'Aba' and 'aba' are both palindromes." },
    ],
    relatedTools: ["text-formatter", "string-reverse", "diff"],
  },

  // ==================== Generator Tools (continued) ====================
  "tts": {
    title: "Text to Speech",
    desc: "Online TTS conversion",
    icon: "🔊",
    category: CATEGORIES.generator,
    seoTitle: "Text to Speech Free — Online Voice Generator, No Download",
    seoDesc: "Free text to speech online. Adjust voice, rate, pitch and volume in your browser. No signup, no download, nothing uploaded.",
    seoKeywords: [
        "text to speech online free tool",
        "TTS voice generator online free",
        "convert text to audio online free",
        "free text to speech browser based",
        "online TTS generator free tool",
        "text to voice online free tool",
        "download TTS audio online free",
        "free online text to speech tool",
        "TTS no signup free online tool",
        "generate speech from text online free",
        "online voice generator free tool",
        "free browser based TTS tool"
      ],
    description: "Speak text aloud using your browser's built-in Web Speech API. Choose from the voices installed on your system, adjust speed, pitch and volume, and hear the result instantly. Useful for accessibility testing, proofreading by ear, language learning and content drafts.",
    howToUse: [
      { heading: "Type or paste text", text: "Enter the text you want to convert to speech (up to ~500 characters for best results)." },
      { heading: "Choose voice and language", text: "Select from available system voices. Different OSes provide different voice options." },
      { heading: "Adjust settings", text: "Set speech rate (speed), pitch, and volume." },
      { heading: "Play or stop", text: "Press Play to hear the text. Press Stop, or edit the text, to cancel playback at any time." },
    ],
    useCases: [
      { title: "Accessibility testing", text: "Test how screen readers will pronounce your app's UI text and error messages." },
      { title: "Language learning", text: "Hear correct pronunciation of foreign language text." },
      { title: "Content creation", text: "Generate voiceovers for videos, presentations, and social media posts." },
    ],
    faq: [
      { q: "Why do I have fewer voices than expected?", a: "Available voices depend on your operating system. macOS has more built-in voices than Windows or Linux. Chrome also provides extra voices via Google's speech synthesis." },
      { q: "Can I use this for commercial voiceovers?", a: "The Web Speech API voices are licensed for personal/system use. For commercial projects, consider a paid TTS API (ElevenLabs, Azure TTS, etc.)." },
      { q: "Is there a character limit?", a: "For best performance, keep input under 500 characters. Longer texts may be truncated or cause slow rendering." },
      { q: "Can I save the speech as an MP3 or WAV file?", a: "No. Browsers deliberately do not expose the audio stream produced by the built-in speech engine, so there is nothing for this page to capture — we will not claim a download that does not work. If you need a file you can keep, copy the text into a tool that can export audio (many operating systems and mobile browsers have a built-in \"Speak Selection\" feature that can record). For production-grade voice-over with downloadable files you would use a dedicated TTS service." },
      { q: "Why does the voice sound robotic compared to AI voices?", a: "This tool uses the voices already installed on your operating system, not a generative AI model. The available voices are chosen by your OS, which is why the list differs between Windows, macOS, Linux and mobile. On macOS and iOS the system voices are the most natural-sounding ones available." },
    ],
    relatedTools: ["lorem-ipsum", "text-formatter", "unicode"],
  },

  "remove-duplicate-lines": {
    title: "Remove Duplicate Lines",
    desc: "Remove duplicate lines from text with multiple modes",
    icon: "📄",
    category: CATEGORIES.text,
    stars: 4,
    seoTitle: "Remove Duplicate Lines Free — Online Tool",
    seoDesc: "Free remove duplicate lines online tool. Remove duplicate lines from text with multiple modes: all, consecutive, unique only.",
    seoKeywords: ["remove duplicate lines online free", "delete duplicate lines text", "text deduplication tool free", "remove duplicates from text online"],
    description: "Remove duplicate lines from text with multiple modes: remove all duplicates (keep first occurrence), remove only consecutive duplicates, or keep only unique lines. Also supports sorting, trimming, and empty line handling.",
    howToUse: [
      { heading: "Paste your text", text: "Enter the text with duplicate lines in the input box." },
      { heading: "Choose mode", text: "Select removal mode: all duplicates, consecutive only, or unique only." },
      { heading: "Configure options", text: "Set newline handling, sorting, and trimming options." },
      { heading: "Remove duplicates", text: "Click Remove Duplicates. Clean text appears in the output." },
    ],
    useCases: [
      { title: "Data cleaning", text: "Remove duplicate entries from CSV data, log files, or text lists." },
      { title: "List deduplication", text: "Clean up email lists, URL lists, or keyword lists." },
      { title: "Log analysis", text: "Remove repeated log entries to focus on unique events." },
    ],
    faq: [
      { q: "What is 'unique only' mode?", a: "Unique only mode keeps only lines that appear exactly once. Lines that appear 2+ times are removed entirely." },
      { q: "Does trimming affect duplicate detection?", a: "Yes. When 'Trim lines' is enabled, '  hello  ' and 'hello' are treated as duplicates because both trim to 'hello'." },
    ],
    relatedTools: ["text-formatter", "diff", "string-reverse"],
  },

  "string-rotate": {
    title: "Rotate Text",
    desc: "Rotate characters in text by N positions",
    icon: "🔃",
    category: CATEGORIES.text,
    stars: 3,
    seoTitle: "Rotate Text Free — Online Tool",
    seoDesc: "Free rotate text online tool. Rotate characters in text by N positions left or right. Multi-line support.",
    seoKeywords: ["rotate text online free", "character rotation tool", "caesar cipher online free", "text rotation tool"],
    description: "Rotate characters in text by N positions left or right. Like a Caesar cipher but for arbitrary rotation amounts. Multi-line mode rotates each line independently.",
    howToUse: [
      { heading: "Enter text", text: "Type or paste the text you want to rotate." },
      { heading: "Set step and direction", text: "Choose rotation step (number of positions) and direction (left or right)." },
      { heading: "Rotate", text: "Click Rotate. The rotated text appears in the output." },
    ],
    useCases: [
      { title: "Caesar cipher exploration", text: "Try different rotation steps to explore Caesar cipher encryption." },
      { title: "Text transformation", text: "Create rotated text effects for puzzles or games." },
      { title: "Data encoding", text: "Apply simple rotation as a step in data encoding pipelines." },
    ],
    faq: [
      { q: "Is this a Caesar cipher?", a: "Yes, when step=3 and right=true, this is exactly the Caesar cipher (rotate by 3). But this tool supports any step value." },
      { q: "What happens with multi-line mode?", a: "Each line is rotated independently. This is useful for rotating multiple strings at once." },
    ],
    relatedTools: ["rot13", "aes-des", "hash"],
  },

  "string-split": {
    title: "Split Text",
    desc: "Split text by separator, regex, length, or chunks",
    icon: "✂️",
    category: CATEGORIES.text,
    stars: 4,
    seoTitle: "Split Text Free — Online Tool",
    seoDesc: "Free split text online tool. Split text by separator, regex, fixed length, or into chunks. Flexible text splitting.",
    seoKeywords: ["split text online free", "text splitter tool free", "split string by delimiter online", "text chunk splitter free"],
    description: "Split text by separator, regex, fixed length, or into a specific number of chunks. Supports custom output separator. Essential for text processing, data parsing, and string manipulation.",
    howToUse: [
      { heading: "Enter text", text: "Type or paste the text you want to split." },
      { heading: "Choose split mode", text: "Select: by symbol (delimiter), by regex, by fixed length, or into N chunks." },
      { heading: "Configure options", text: "Set separator, regex pattern, length, or chunk count. Set output separator." },
      { heading: "Split", text: "Click Split. The split parts appear in the output, joined by the output separator." },
    ],
    useCases: [
      { title: "CSV parsing", text: "Split CSV lines by comma to extract individual fields." },
      { title: "Text chunking", text: "Split long text into fixed-length chunks for processing or display." },
      { title: "Data transformation", text: "Split text by regex patterns (e.g. split by whitespace, punctuation)." },
    ],
    faq: [
      { q: "What is 'by length' mode?", a: "Splits text into substrings of exactly N characters (except possibly the last chunk). Useful for fixed-width text processing." },
      { q: "What is 'into chunks' mode?", a: "Splits text into exactly N chunks of approximately equal size. You can also add prefix/suffix to each chunk." },
    ],
    relatedTools: ["string-join", "text-formatter", "regex"],
  },

  "string-join": {
    title: "Join Lines",
    desc: "Join multiple lines into one with a separator",
    icon: "🤝",
    category: CATEGORIES.text,
    stars: 4,
    seoTitle: "Join Lines Free — Online Tool",
    seoDesc: "Free join lines online tool. Join multiple text lines into one line with a custom separator. Remove blank lines and trim spaces.",
    seoKeywords: ["join lines online free", "merge lines into one", "text join tool free", "concatenate lines online"],
    description: "Join multiple text lines into a single line with a custom separator. Optionally remove blank lines and trim trailing spaces from each line. The inverse of the Split Text tool.",
    howToUse: [
      { heading: "Enter text lines", text: "Type or paste text with multiple lines in the input box." },
      { heading: "Set separator", text: "Choose the separator to insert between lines (comma, space, newline, etc.)." },
      { heading: "Configure options", text: "Toggle blank line removal and trailing space trimming." },
      { heading: "Join", text: "Click Join Lines. The merged line appears in the output." },
    ],
    useCases: [
      { title: "CSV creation", text: "Join lines with comma separator to create CSV data." },
      { title: "Array creation", text: "Join lines with comma+space to create JavaScript/Python arrays." },
      { title: "Sentence merging", text: "Join lines with space to merge broken sentences into paragraphs." },
    ],
    faq: [
      { q: "What happens to blank lines?", a: "When 'Delete blank lines' is enabled, blank lines are removed before joining. Otherwise, they produce empty segments in the output." },
      { q: "Is this the inverse of Split Text?", a: "Yes. If you split by comma and then join by comma, you get back the original text (minus blank lines and trailing spaces if those options are enabled)." },
    ],
    relatedTools: ["string-split", "text-formatter", "csv-json"],
  },

  "string-repeat": {
    title: "Repeat Text",
    desc: "Repeat text N times with a delimiter",
    icon: "🔁",
    category: CATEGORIES.text,
    stars: 3,
    seoTitle: "Repeat Text Free — Online Tool",
    seoDesc: "Free repeat text online tool. Repeat text N times with a custom delimiter. Generate test data and patterns.",
    seoKeywords: ["repeat text online free", "text repeater tool", "string repetition online", "generate repeated text free"],
    description: "Repeat text N times with a custom delimiter between copies. Useful for generating test data, repeated patterns, filler text, or any situation where you need multiple copies of the same string.",
    howToUse: [
      { heading: "Enter text", text: "Type or paste the text you want to repeat." },
      { heading: "Set repeat count", text: "Enter the number of times to repeat the text." },
      { heading: "Set delimiter", text: "Choose the separator to insert between repeated copies (space, comma, newline, etc.)." },
      { heading: "Repeat", text: "Click Repeat Text. The repeated text appears in the output." },
    ],
    useCases: [
      { title: "Test data generation", text: "Generate repeated test data for development and testing." },
      { title: "Pattern creation", text: "Create repeated patterns for text art, dividers, or formatting." },
      { title: "Filler text", text: "Generate filler text for layout testing or placeholder content." },
    ],
    faq: [
      { q: "Can I repeat without a separator?", a: "Yes. Set the delimiter to empty string (delete all characters in the delimiter field)." },
      { q: "Is there a limit on repeat count?", a: "The tool processes in your browser, so very large repeat counts (e.g. 100,000+) may cause performance issues. For reasonable counts (under 10,000), it works fine." },
    ],
    relatedTools: ["text-formatter", "lorem-ipsum", "string-reverse"],
  },

  // ==================== Network Tools ====================
  "ip-calc": {
    title: "IP Calculator",
    desc: "IP address calculation tool",
    icon: "🌐",
    category: CATEGORIES.network,
    seoTitle: "IP Calculator Free — Online Tool",
    seoDesc: "Free ip calculator online tool. IP address calculation tool 100% browser-based, no signup required.",
    seoKeywords: [
        "IP calculator online free tool",
        "subnet calculator online free",
        "IPv4 calculator online free tool",
        "free IP calculator browser based",
        "online IP address calculator free",
        "subnet mask calculator online free",
        "IP range calculator online free tool",
        "free online network calculator tool",
        "CIDR calculator online free tool",
        "IPv4 subnet calculator online free",
        "online IP math calculator free tool",
        "free network tools browser based"
      ],
    description: "Calculate IPv4 and IPv6 subnet information: network address, broadcast address, CIDR notation, wildcard mask, and usable host range. Supports CIDR notation (192.168.1.0/24) and subnet mask input. Essential for network engineers, DevOps, and cloud infrastructure planning.",
    howToUse: [
      { heading: "Enter IP and subnet", text: "Type an IPv4 or IPv6 address with CIDR suffix (e.g., 192.168.1.0/24)." },
      { heading: "View results", text: "Network address, broadcast address, usable host range, total hosts, and subnet mask are displayed." },
      { heading: "Copy results", text: "Copy individual values or the full subnet report." },
    ],
    useCases: [
      { title: "Cloud VPC planning", text: "Calculate subnet sizes for AWS VPC, Azure VNet, or GCP VPC subnets." },
      { title: " firewall rule configuration", text: "Determine the correct CIDR block for firewall allow/deny rules." },
      { title: "Network documentation", text: "Generate subnet calculation reports for network architecture diagrams." },
    ],
    faq: [
      { q: "What is CIDR?", a: "Classless Inter-Domain Routing. /24 means the first 24 bits are the network portion. /32 is a single host. Smaller number = larger subnet." },
      { q: "Why can't I use the network address or broadcast address?", a: "Network address (all host bits 0) identifies the subnet. Broadcast address (all host bits 1) is for broadcast traffic. Neither can be assigned to a host." },
      { q: "Does this support IPv6?", a: "Yes. Enter an IPv6 address with CIDR suffix (e.g., 2001:db8::/32). IPv6 subnetting works differently from IPv4 — typically /64 for LAN segments." },
    ],
    relatedTools: ["ip-radix", "user-agent"],
  },

  "random-port-generator": {
    title: "Random Port Generator",
    desc: "Generate random network port numbers",
    icon: "🔌",
    category: CATEGORIES.network,
    stars: 4,
    seoTitle: "Random Port Generator Free — Online Tool",
    seoDesc: "Free random port generator online tool. Generate random network port numbers for testing. Supports well-known, registered, and dynamic port ranges.",
    seoKeywords: ["random port generator online free", "generate random ports", "network port generator free", "random TCP port generator", "port number generator online"],
    description: "Generate random network port numbers for testing, development, and configuration. Supports standard IANA port ranges: Well-Known (1-1023), Registered (1024-49151), and Dynamic/Private (49152-65535). Optionally allow duplicates, sort results, and set custom range.",
    howToUse: [
      { heading: "Set count", text: "Enter the number of ports to generate (1-1000)." },
      { heading: "Choose port range", text: "Select a standard range or set a custom min/max." },
      { heading: "Configure options", text: "Toggle duplicate allowance and result sorting." },
      { heading: "Generate", text: "Click Generate Ports. The ports appear in the result grid." },
    ],
    useCases: [
      { title: "Development testing", text: "Generate random ports for testing application connectivity and port conflict scenarios." },
      { title: "Configuration templates", text: "Generate port numbers for Docker Compose, Kubernetes, or firewall rule templates." },
      { title: "Security testing", text: "Generate random high-numbered ports to test firewall rules and port scanning defenses." },
    ],
    faq: [
      { q: "What are Well-Known ports?", a: "Ports 1-1023 are reserved for system services (HTTP 80, HTTPS 443, SSH 22, etc.). Most OSes require admin privileges to bind to these ports." },
      { q: "What port range should I use for my app?", a: "For custom applications, use Registered ports (1024-49151) or Dynamic ports (49152-65535). Avoid Well-Known ports unless you're implementing a standard service." },
    ],
    relatedTools: ["ip-calc", "user-agent"],
  },

  "user-agent": {
    title: "User-Agent Parser",
    desc: "Parse browser UA strings",
    icon: "🤖",
    category: CATEGORIES.network,
    seoTitle: "User-Agent Parser Free — Online Tool",
    seoDesc: "Free user-agent parser online tool. Parse browser UA strings 100% browser-based, no signup required.",
    seoKeywords: [
        "user agent parser online free tool",
        "parse user agent string online free",
        "user agent detector online free tool",
        "free user agent parser browser based",
        "online user agent analyzer free tool",
        "detect browser from user agent online",
        "user agent string decoder online free",
        "free online user agent parsing tool",
        "browser detector online free tool",
        "user agent info extractor online free",
        "online device detector from UA free",
        "free web developer user agent tool"
      ],
    description: "Parse User-Agent strings to detect browser, operating system, device type, and rendering engine. Useful for debugging analytics discrepancies, implementing device-specific logic, and understanding your site's traffic. Also includes a UA string generator for testing.",
    howToUse: [
      { heading: "Paste a User-Agent string", text: "Type or paste a UA string (e.g., from your server logs or browser dev tools)." },
      { heading: "Parse", text: "Click Parse. The browser, OS, device type, and engine are displayed." },
      { heading: "Generate test UA (optional)", text: "Generate UA strings for specific browsers/devices to test your site's responsive behavior." },
    ],
    useCases: [
      { title: "Analytics debugging", text: "Verify that your analytics tool is correctly identifying browser and OS from UA strings." },
      { title: "Device-specific logic", text: "Test UA parsing logic in your code that serves different content to mobile vs. desktop." },
      { title: "Bot detection", text: "Identify search engine bots (Googlebot, Bingbot) vs. real user traffic in server logs." },
    ],
    faq: [
      { q: "Are User-Agent strings reliable for device detection?", a: "They can be spoofed. For reliable device detection, use a combination of UA parsing, screen size detection, and feature detection." },
      { q: "What is the difference between UA detection and feature detection?", a: "UA detection checks the browser name/version string. Feature detection (modern approach) checks if a specific API exists (e.g., 'fetch' in window). Feature detection is more reliable." },
      { q: "Is this tool affiliated with any browser vendor?", a: "No. This is an independent utility. UA parsing is based on the public UA string specification." },
    ],
    relatedTools: ["ip-calc", "regex", "json-formatter"],
  },

  // ==================== Other Tools ====================
  "coin-flip": {
    title: "Coin Flip",
    desc: "Random coin flip simulator",
    icon: "🪙",
    category: CATEGORIES.utility,
    seoTitle: "Coin Flip Free — Online Categories.Utility Tool",
    seoDesc: "Free coin flip online tool. Random coin flip simulator 100% browser-based, no signup required.",
    seoKeywords: ['coin flip online free', 'free coin flip tool', 'coin flip no signup', 'online coin flip browser', 'Craftisle coin flip'],
    description: "Flip a virtual coin with realistic animation and sound. Uses cryptographic randomness for true 50/50 probability. Perfect for decision making, games, disputes, and probability experiments. Tracks flip history and statistics.",
    howToUse: [
      { heading: "Click Flip", text: "Press the Flip button to toss the coin. Watch the animation." },
      { heading: "View result", text: "The result (Heads or Tails) is displayed with animation." },
      { heading: "Flip again", text: "Click again for another toss. Statistics are tracked automatically." },
    ],
    useCases: [
      { title: "Decision making", text: "Can't decide between two options? Let the coin decide." },
      { title: "Games and sports", text: "Determine starting positions, possession, or resolve tie-breakers." },
      { title: "Probability teaching", text: "Demonstrate the law of large numbers by tracking results over many flips." },
    ],
    faq: [
      { q: "Is the coin flip truly random?", a: "Yes. We use the browser's Crypto.getRandomValues() API, which provides cryptographic-quality randomness." },
      { q: "Can I customize the coin faces?", a: "Currently the tool shows standard Heads/Tails. Custom labels (Yes/No, A/B) is a planned feature." },
      { q: "Is there a history of my flips?", a: "Yes! The tool tracks your flip history and statistics (heads count, tails count, percentage) in the current session." },
    ],
    relatedTools: ["random-string", "random-group", "wheel"],
  },

  "counter": {
    title: "Counter",
    desc: "Simple counter tool",
    icon: "🔢",
    category: CATEGORIES.utility,
    seoTitle: "Counter Free — Online Categories.Utility Tool",
    seoDesc: "Free counter online tool. Simple counter tool 100% browser-based, no signup required.",
    seoKeywords: [
        "counter online free tool",
        "online counter free tool",
        "click counter online free tool",
        "free counter browser based tool",
        "online visitor counter free tool",
        "count clicks online free tool",
        "free online counting tool",
        "tap counter online free tool",
        "counter no signup free online tool",
        "online number counter free tool",
        "free browser based counter tool"
      ],
    description: "A simple, accessible counter with increment, decrement, reset, and custom step size. Features keyboard shortcuts, session persistence, and a large display. Perfect for counting items, tracking reps at the gym, or any situation where you need a quick tally.",
    howToUse: [
      { heading: "Click + or -", text: "Use the buttons or keyboard arrow keys to increment or decrement." },
      { heading: "Set step size", text: "Change the step size (default: 1) to count by 5s, 10s, etc." },
      { heading: "Reset", text: "Click Reset to set the counter back to 0." },
    ],
    useCases: [
      { title: "Gym reps tracking", text: "Count exercise repetitions during workouts." },
      { title: "Inventory counting", text: "Tally items during stocktakes or inventory audits." },
      { title: "Event attendance", text: "Count people as they enter a venue or event." },
    ],
    faq: [
      { q: "Does the counter persist after refresh?", a: "Yes. The counter value is saved in your browser's local storage and restored when you return." },
      { q: "Is there a maximum value?", a: "The counter uses 32-bit signed integer range (-2,147,483,648 to 2,147,483,647). Practically unlimited for normal use." },
      { q: "Can I share the counter with someone?", a: "Currently the counter is local to your browser. A 'share count' feature is planned." },
    ],
    relatedTools: ["stopwatch", "countdown", "pomodoro"],
  },

  "countdown": {
    title: "Countdown",
    desc: "Custom countdown timer",
    icon: "⏳",
    category: CATEGORIES.utility,
    seoTitle: "Countdown Free — Online Categories.Utility Tool",
    seoDesc: "Free countdown online tool. Custom countdown timer 100% browser-based, no signup required.",
    seoKeywords: [
        "countdown timer online free",
        "online countdown clock free tool",
        "countdown to date calculator online",
        "event countdown timer free",
        "days until date calculator online",
        "countdown timer no signup free",
        "countdown to birthday online free",
        "countdown timer browser based",
        "how many days until calculator free",
        "countdown timer with sound online free"
      ],
    description: "Create custom countdown timers for events, deadlines, or Pomodoro sessions. Set hours, minutes, and seconds. Features a visual progress bar, optional alarm sound, and fullscreen mode.",
    howToUse: [
      { heading: "Set the duration", text: "Enter hours, minutes, and seconds for your countdown." },
      { heading: "Start the timer", text: "Click Start. The countdown begins with a visual progress bar." },
      { heading: "Get notified", text: "When time is up, an alarm sound plays and the browser tab flashes." },
    ],
    useCases: [
      { title: "Presentation timing", text: "Keep your conference talks or class presentations on schedule." },
      { title: "Pomodoro sessions", text: "Set a 25-minute timer for focused work sessions with 5-minute breaks." },
      { title: "Event countdown", text: "Set a countdown to an important deadline and keep the tab open for live tracking." },
    ],
    faq: [
      { q: "Will the alarm sound if I switch tabs?", a: "Yes. The alarm uses the Web Audio API and will play even if the tab is in the background (with your permission)." },
      { q: "Can I save multiple countdowns?", a: "The current version supports one active countdown. You can bookmark the page with a URL parameter for quick access." },
      { q: "Does it work offline?", a: "Yes. Once the page loads, the countdown timer works entirely offline." },
    ],
    relatedTools: ["stopwatch", "pomodoro", "counter"],
  },

  "stopwatch": {
    title: "Stopwatch",
    desc: "Online stopwatch tool",
    icon: "⏱️",
    category: CATEGORIES.utility,
    seoTitle: "Stopwatch Free — Online Categories.Utility Tool",
    seoDesc: "Free stopwatch online tool. Online stopwatch tool 100% browser-based, no signup required.",
    seoKeywords: ['stopwatch online free', 'free stopwatch tool', 'stopwatch no signup', 'online stopwatch browser', 'Craftisle stopwatch'],
    description: "A precise stopwatch with start, pause, lap, and reset functions. Features millisecond precision, lap history, and fullscreen mode. Uses performance.now() for high-precision timing. Essential for sports timing, experiments, and productivity tracking.",
    howToUse: [
      { heading: "Click Start", text: "Press Start to begin timing. The display shows HH:MM:SS.mmm." },
      { heading: "Record laps (optional)", text: "Click Lap to record split times without stopping the main timer." },
      { heading: "Pause or Reset", text: "Pause to freeze the time. Reset to set back to 00:00:00.000." },
    ],
    useCases: [
      { title: "Sports timing", text: "Time runs, swims, cycles, or any sporting activity with lap splits." },
      { title: "Productivity tracking", text: "Time how long specific tasks take to identify productivity bottlenecks." },
      { title: "Science experiments", text: "Measure precise time intervals for physics or chemistry experiments." },
    ],
    faq: [
      { q: "How precise is this stopwatch?", a: "It uses performance.now() which has microsecond precision in modern browsers. Display is limited to milliseconds (mmm)." },
      { q: "Does the stopwatch keep running if I switch tabs?", a: "Yes. The timer uses the Web Worker API to keep timing accurate even when the tab is in the background." },
      { q: "Is there a limit to lap history?", a: "Up to 99 laps can be recorded in a single session. Older laps scroll off the top." },
    ],
    relatedTools: ["countdown", "pomodoro", "counter"],
  },

  "pomodoro": {
    title: "Pomodoro Timer",
    desc: "Pomodoro technique timer",
    icon: "🍅",
    category: CATEGORIES.utility,
    seoTitle: "Pomodoro Timer Free — Online Tool",
    seoDesc: "Free pomodoro timer online tool. Pomodoro technique timer 100% browser-based, no signup required.",
    seoKeywords: [
        "pomodoro timer online free tool",
        "online pomodoro timer free tool",
        "free pomodoro browser based tool",
        "pomodoro technique timer online free",
        "online focus timer free tool",
        "free online pomodoro productivity tool",
        "pomodoro no signup free online",
        "online study timer free tool",
        "free browser based pomodoro tool",
        "work break timer online free tool"
      ],
    description: "Implement the Pomodoro Technique with a customizable timer: 25 minutes focused work, 5 minutes short break, 15 minutes long break after 4 cycles. Tracks completed pomodoros, sends desktop notifications, and works offline. Boost your productivity with structured work intervals.",
    howToUse: [
      { heading: "Start a Pomodoro", text: "Click Start to begin a 25-minute focused work session." },
      { heading: "Work until the timer rings", text: "Stay focused. The timer will alert you when 25 minutes are up." },
      { heading: "Take a break", text: "Take a 5-minute short break. After 4 pomodoros, take a 15-30 minute long break." },
      { heading: "Repeat", text: "Track your completed pomodoros and aim for 8 per day." },
    ],
    useCases: [
      { title: "Deep work sessions", text: "Structure your day into focused 25-minute blocks with enforced breaks." },
      { title: "Study sessions", text: "Use Pomodoro intervals for studying, with breaks to prevent burnout." },
      { title: "Team productivity", text: "Sync Pomodoro timers with your team for collective focused work sessions." },
    ],
    faq: [
      { q: "What is the science behind Pomodoro?", a: "The technique leverages the brain's natural ultradian rhythm (90-120 min cycles) by breaking work into manageable 25-min chunks with rest intervals." },
      { q: "Can I customize the interval lengths?", a: "Yes. You can adjust work duration (default 25 min), short break (5 min), and long break (15 min) in settings." },
      { q: "Does it work offline?", a: "Yes. The timer is entirely client-side and works offline once loaded." },
    ],
    relatedTools: ["countdown", "stopwatch", "counter"],
  },

  "wheel": {
    title: "Spin Wheel",
    desc: "Random spin wheel tool",
    icon: "🎡",
    category: CATEGORIES.utility,
    seoTitle: "Spin Wheel Free — Online Categories.Utility Tool",
    seoDesc: "Free spin wheel online tool. Random spin wheel tool 100% browser-based, no signup required.",
    seoKeywords: [
        "spin wheel online free tool",
        "online spinning wheel free tool",
        "free wheel spinner browser based",
        "random name picker wheel online free",
        "online decision wheel free tool",
        "free online spin wheel picker tool",
        "wheel no signup free online tool",
        "online raffle wheel free tool",
        "free browser based wheel spinner",
        "custom wheel spinner online free tool"
      ],
    description: "Create a custom spin wheel with your own labels and colors. Add up to 50 segments. Features realistic spin animation, sound effects, and result history. Perfect for giveaways, random name picking, and decision making.",
    howToUse: [
      { heading: "Add wheel segments", text: "Type labels for each wheel segment. Set colors or use auto-colors." },
      { heading: "Spin the wheel", text: "Click Spin. Watch the wheel spin with realistic physics." },
      { heading: "View result", text: "The winning segment is highlighted. Result is added to history." },
    ],
    useCases: [
      { title: "Giveaways and contests", text: "Pick random winners for raffles, giveaways, or prize draws." },
      { title: "Classroom name picker", text: "Randomly select students for questions or presentations." },
      { title: "Decision making", text: "Can't decide where to eat? Put options on the wheel and spin." },
    ],
    faq: [
      { q: "Is the spin truly random?", a: "Yes. The stopping position uses cryptographic randomness, not a predictable animation path." },
      { q: "Can I save my wheel configuration?", a: "Yes. The wheel configuration is saved in your browser's local storage." },
      { q: "Is there a segment limit?", a: "Up to 50 segments per wheel. For more, consider splitting into multiple wheels." },
    ],
    relatedTools: ["random-group", "coin-flip", "random-string"],
  },

  "scoreboard": {
    title: "Scoreboard",
    desc: "Real-time score tracker",
    icon: "📊",
    category: CATEGORIES.utility,
    seoTitle: "Scoreboard Free — Online Categories.Utility Tool",
    seoDesc: "Free scoreboard online tool. Real-time score tracker 100% browser-based, no signup required.",
    seoKeywords: [
        "scoreboard online free tool",
        "online scoreboard free tool",
        "free scoreboard browser based tool",
        "sports scoreboard online free tool",
        "online game score tracker free tool",
        "free online scoreboard keeper tool",
        "scoreboard no signup free online",
        "online score counter free tool",
        "free browser based scoreboard tool",
        "tournament scoreboard online free tool"
      ],
    description: "Track scores for games, sports, quizzes, and competitions with a real-time scoreboard. Supports multiple players/teams, undo last change, and fullscreen presentation mode. Perfect for trivia nights, classroom games, and friendly competitions.",
    howToUse: [
      { heading: "Add players/teams", text: "Type names for each player or team. Set initial scores (default 0)." },
      { heading: "Update scores", text: "Click + or - buttons to update scores. Changes animate in real-time." },
      { heading: "Fullscreen mode", text: "Click Fullscreen to display the scoreboard on a projector or large screen." },
    ],
    useCases: [
      { title: "Trivia nights", text: "Track team scores during pub quizzes or trivia events." },
      { title: "Classroom games", text: "Keep score for educational games and friendly classroom competitions." },
      { title: "Sports matches", text: "Track points for casual games (basketball, table tennis, etc.)." },
    ],
    faq: [
      { q: "Does the scoreboard persist after refresh?", a: "Yes. Scores are saved in your browser's local storage." },
      { q: "Can I share the scoreboard on a big screen?", a: "Yes! Use fullscreen mode and connect your device to a projector or TV." },
      { q: "Is there an undo feature?", a: "Yes. Click Undo to revert the last score change." },
    ],
    relatedTools: ["counter", "wheel", "random-group"],
  },

  "keyboard": {
    title: "Keyboard Test",
    desc: "Online keyboard key tester",
    icon: "⌨️",
    category: CATEGORIES.dev,
    seoTitle: "Keyboard Test Free — Online Categories.Dev Tool",
    seoDesc: "Free keyboard test online tool. Online keyboard key tester 100% browser-based, no signup required.",
    seoKeywords: [
        "online keyboard tester free tool",
        "keyboard keys tester online free",
        "free keyboard tester browser based",
        "keyboard key rollover tester online",
        "online keyboard diagnostic free tool",
        "free online keyboard testing tool",
        "keyboard tester no signup free online",
        "online key press detector free tool",
        "free browser based keyboard tool",
        "mechanical keyboard tester online free"
      ],
    description: "Test all keys on your keyboard in real-time. Detects key presses, shows key codes (key, code, keyCode), and identifies unresponsive or stuck keys. Supports modifier keys detection and displays which keys are being held simultaneously. Essential for troubleshooting keyboard hardware issues.",
    howToUse: [
      { heading: "Focus the test area", text: "Click on the keyboard test area to give it focus." },
      { heading: "Press keys", text: "Type on your keyboard. Each key press lights up on the virtual keyboard." },
      { heading: "Check key codes", text: "View the key (character), code (physical key), and keyCode (legacy) values for each keypress." },
    ],
    useCases: [
      { title: "Keyboard troubleshooting", text: "Identify dead or stuck keys on a physical keyboard." },
      { title: "Keybinding development", text: "Understand which key codes your app will receive for specific key combinations." },
      { title: "Accessibility testing", text: "Verify that all keys on a specialized keyboard (ergonomic, gaming) are recognized." },
    ],
    faq: [
      { q: "What is the difference between key and code?", a: "'key' is the character value (e.g., 'a', 'A', '1'). 'code' is the physical key position (e.g., 'KeyA') regardless of keyboard layout." },
      { q: "Why doesn't my media key show up?", a: "Media keys (play/pause, volume) are often handled at the OS level and don't generate standard keyboard events. They may not appear in the tester." },
      { q: "Is this tool useful for game development?", a: "Yes. Use it to understand which physical keys map to which key codes when implementing WASD or arrow key controls." },
    ],
    relatedTools: ["color-picker", "unicode", "case-converter"],
  },

  // ==================== Image Tools ====================
  "image-resize": {
    title: "Image Resizer",
    desc: "Resize images by width, height, or fit mode",
    icon: "📐",
    category: CATEGORIES.image,
    seoTitle: "Image Resizer — Resize Image to Exact Pixel Size Online Free",
    seoDesc: "Resize JPG, PNG or WebP to exact pixel dimensions — passport photo sizes, ID photos, social media sizes. Processed and deleted on our server, never stored.",
    seoKeywords: [
        "image resizer online free tool",
        "resize image online free tool",
        "free image resizer browser based",
        "change image size online free tool",
        "online photo resizer free tool",
        "free online image dimension tool",
        "image resizer no signup free online",
        "resize image to exact pixel size online free",
        "free browser based image resizer",
        "resize PNG JPG online free tool",
        "resize image to passport size",
        "passport photo size35x45mm",
        "resize image for id photo",
        "2x2 inch photo size in pixels",
        "resize image to specific dimensions",
        "resize image to 100kb",
        "resize image to 20kb",
        "resize image to 200kb",
        "resize image to 400kb",
        "resize image to specific file size",
        "make image file size less than 100kb"
      ],
    description: "Resize an image to exact pixel dimensions, with fit modes (cover, contain, stretch) and your choice of JPG, PNG or WebP output. Processing happens on our server and the file is deleted straight afterwards — it is never stored. Covers the two jobs people actually need it for: shrinking a photo to a fixed pixel size that a form or print shop demands, and generating multiple sizes from one source for responsive images. Note that pixels and bytes are two different limits: this tool sets pixel dimensions, and a request like \"resize image to 100KB\" is a file-size ceiling — use the image compressor's target-size mode for that.",
    howToUse: [
      { heading: "Upload an image", text: "Drag and drop an image or click to browse." },
      { heading: "Set target size", text: "Enter target width and height in pixels. Choose fit mode: Cover (crop), Contain (letterbox), or Stretch." },
      { heading: "Choose output format", text: "Select JPG, PNG or WebP. Set quality for lossy formats." },
      { heading: "Resize and download", text: "Click Resize. Preview and download the result." },
    ],
    useCases: [
      { title: "Passport and ID photos", text: "Resize to the exact pixel dimensions a passport or ID application asks for — 35×45mm at 300 DPI is 413×531px, 2×2in at 300 DPI is 600×600px." },
      { title: "Social media images", text: "Resize images to exact dimensions required by Twitter, Instagram, Facebook, LinkedIn." },
      { title: "Web optimization", text: "Generate multiple sizes from a single source image for responsive srcset." },
      { title: "Print preparation", text: "Resize images to print resolution (300 DPI) from screen resolution (72 DPI)." },
    ],
    faq: [
      { q: "How do I resize an image to exact pixel dimensions?", a: "Enter the width and height in pixels, pick a fit mode, and convert. Cover fills the box and crops the overflow, Contain fits the whole image inside the box and leaves letterbox bars, Stretch forces the exact dimensions and distorts if the aspect ratio differs." },
      { q: "What size do I need for a passport photo or ID photo?", a: "It depends on the country and the document. Common ones: 35×45mm at 300 DPI = 413×531 pixels, 2×2in at 300 DPI = 600×600 pixels, 25×35mm at 300 DPI = 295×413 pixels. Enter those pixel numbers directly. Note that resizing changes the file, not the face position — for documents that reject images, produce the crop first and resize second." },
      { q: "Can I resize an image without losing quality?", a: "Always use the largest available source. Downscaling throws away real pixel data and cannot be recovered, and enlarging invents detail that was never there. Resizing a small thumbnail up to 600×600 produces a soft, blocky result; start from the original camera file." },
      { q: "What fit mode should I use?", a: "Cover = crop to fill (may cut off edges). Contain = fit inside (may add letterbox). Stretch = force exact dimensions (may distort)." },
      { q: "What is the best output format?", a: "WebP = smallest file size with good quality. JPG = max compatibility and no transparency. PNG = only if you need transparency, and expect a larger file." },
      { q: "How do I resize an image to 20KB, 100KB or 200KB? Resize image to a specific file size", a: "Resizing here works in pixels, not in bytes. If a portal says \"resize image to 100KB\" or \"make image less than 200KB\", it is stating a file-size ceiling, not a pixel size — use the image compressor, which has a target-size mode that searches for the exact byte count (20KB / 100KB / 200KB / 400KB / 1MB / 2MB) by walking the quality slider down until the output fits. Resize first if you also need smaller dimensions, then compress to the byte limit. Typical upload ceilings are 100KB for a single avatar, 200KB–1MB for a form photo, and 2MB for a document scan." },
      { q: "Is my image data private?", a: "The file is uploaded to our server to be resized, then deleted immediately after processing — it is never written to disk and never kept. It does leave your device while it is being processed, so avoid this tool for images that must never transit a third-party server. For purely local resizing with no upload at all, use the image compressor, which runs entirely in your browser." },
    ],
    relatedTools: ["image-compress", "image-convert", "image-crop"],
  },

  "image-crop": {
    title: "Image Cropper",
    desc: "Crop images to exact pixel coordinates",
    icon: "✂️",
    category: CATEGORIES.image,
    seoTitle: "Image Cropper Free — Online Tool",
    seoDesc: "Free image cropper online tool. Crop images to exact pixel coordinates. Processed on our servers, no signup required.",
    seoKeywords: [
        "crop image online free",
        "image cropper online free tool",
        "crop photo online free no signup",
        "free image cropping tool browser based",
        "crop jpg png online free",
        "online photo cropper with aspect ratio",
        "crop image to square online free",
        "image crop and resize online free",
        "free online image cutter tool",
        "crop picture online free tool"
      ],
    description: "Crop images to exact pixel coordinates with an interactive crop box. Supports aspect ratio lock (1:1, 4:3, 16:9, freeform) and preset sizes. Server-side processing with Sharp for high-quality output. Essential for profile pictures, social media posts, and print layouts.",
    howToUse: [
      { heading: "Upload an image", text: "Drag and drop an image or click to browse." },
      { heading: "Adjust crop box", text: "Drag the corners to set the crop region. Or enter exact X, Y, width, height values." },
      { heading: "Set aspect ratio (optional)", text: "Lock aspect ratio to 1:1 (square), 4:3, 16:9, or freeform." },
      { heading: "Crop and download", text: "Click Crop. Download the result as JPG, PNG, or WebP." },
    ],
    useCases: [
      { title: "Profile pictures", text: "Crop photos to 1:1 square for profile pictures (Twitter, LinkedIn, GitHub)." },
      { title: "Social media posts", text: "Crop to 16:9 (landscape) or 9:16 (portrait/story) for social platforms." },
      { title: "Print layouts", text: "Crop images to exact print dimensions (e.g., 4×6 inches at 300 DPI)." },
    ],
    faq: [
      { q: "Can I crop to a specific aspect ratio?", a: "Yes. Lock the aspect ratio to 1:1, 4:3, 16:9, or any custom ratio." },
      { q: "Does cropping reduce image quality?", a: "Cropping itself doesn't reduce quality. But if you crop a small region and then enlarge it, quality will degrade. Always start with the highest-resolution source available." },
      { q: "Is my image data private?", a: "Images are processed server-side and deleted after processing. Not permanently stored." },
    ],
    relatedTools: ["image-resize", "image-compress", "image-border"],
  },
  "image-change-opacity": {
    useCases: [{title: "Text over imagery",text: "Fade a background image so overlaid text stays legible without editing the photo itself."},{title: "Layering assets",text: "Make an overlay semi-transparent so the artwork underneath shows through."},{title: "Watermark-style previews",text: "Produce a faded copy for a client proof or a mock-up."}],
    title: "Change Image Opacity",
    desc: "Adjust image opacity (solid or gradient mode)",
    icon: "🔳",
    category: CATEGORIES.image,
    seoTitle: "Change Image Opacity Free — Online Tool",
    seoDesc: "Free change image opacity online tool. Adjust transparency with solid or gradient mode. 100% browser-based.",
    seoKeywords: ["change opacity", "image opacity", "transparent image", "adjust transparency"],
    description: "Adjust image opacity with solid or gradient mode.",
    howToUse: [
      { heading: "Upload Image", text: "Select an image file to process." },
      { heading: "Adjust Opacity", text: "Set opacity level (0-1) and mode (solid/gradient)." },
      { heading: "Download", text: "Download the processed image." }
    ],
    faq: [
      { q: "What does solid mode do?", a: "Solid mode applies the same opacity level to all pixels." },
      { q: "What does gradient mode do?", a: "Gradient mode creates a smooth opacity transition (linear or radial)." },
    
      { q: "Does changing opacity upload my image?", a: "No. The opacity change is applied to the image in your browser, so the file stays on your device." },],
    relatedTools: ["image-crop", "image-resize", "image-rotate"]
  },

  "image-create-transparent": {
    useCases: [{title: "Product cut-outs",text: "Turn a photo on a flat backdrop into a transparent PNG ready for a catalogue or a listing."},{title: "Logo preparation",text: "Strip a solid background from a logo so it can sit on any surface."},{title: "Design assets",text: "Prepare images for placement in a layout where the page background needs to show through."}],
    title: "Create Transparent PNG",
    desc: "Make specific colors transparent in an image",
    icon: "🔴",
    category: CATEGORIES.image,
    seoTitle: "Create Transparent PNG Free — Online Tool",
    seoDesc: "Free create transparent PNG online tool. Make specific colors transparent. 100% browser-based.",
    seoKeywords: ["transparent png", "remove background", "color to transparent", "create transparent"],
    description: "Make specific colors in an image transparent.",
    howToUse: [
      { heading: "Upload Image", text: "Select an image file to process." },
      { heading: "Select Color", text: "Choose the color to make transparent and set similarity threshold." },
      { heading: "Download", text: "Download the transparent PNG." }
    ],
    faq: [
      { q: "What is similarity?", a: "Similarity controls how closely matching colors are included (0-100%)." },
      { q: "What format is the output?", a: "The output is a PNG file with transparency." },
    
      { q: "Is my image uploaded to make it transparent?", a: "No. Transparency is applied client-side in your browser — the image is not sent anywhere." },],
    relatedTools: ["image-crop", "image-resize", "image-compress"]
  },

  "image-split": {
    useCases: [{title: "Splitting sprite sheets",text: "Break an animation sheet into individual frames for use in a game or a web project."},{title: "Working around upload limits",text: "Split a large image into smaller pieces when a service caps the file size you can send."},{title: "Preparing tiles or slices",text: "Cut a panorama or a wide banner into even tiles for a layout or a scroll effect."}],
    title: "Split Image",
    desc: "Split an image into multiple tiles",
    icon: "✂️",
    category: CATEGORIES.image,
    seoTitle: "Split Image Free — Online Tool",
    seoDesc: "Free split image online tool. Split an image into multiple tiles. 100% browser-based.",
    seoKeywords: ["split image", "image tiles", "divide image", "image grid"],
    description: "Split an image into multiple tiles of specified size.",
    howToUse: [
      { heading: "Upload Image", text: "Select an image file to split." },
      { heading: "Set Tile Size", text: "Enter the width and height of each tile in pixels." },
      { heading: "Download", text: "Download all tiles as separate PNG files." }
    ],
    faq: [
      { q: "What happens to edge tiles?", a: "Edge tiles are automatically resized to fit the remaining pixels." },
      { q: "What format are the tiles?", a: "All tiles are saved as PNG files." },
    
      { q: "Do I need to upload an image to split it?", a: "No. The split runs in your browser, so the image stays on your device throughout." },],
    relatedTools: ["image-crop", "image-resize", "image-to-pixel"]
  },

  // ==================== Image: upscale / OCR / editor ====================
  // 三页此前是“幽灵页”：/tools/image-upscale 与 /tools/ai-image-editor 的
  // page.tsx 与 /tools/ocr-text 逐字节相同（md5 e4a4929c…），即 image-upscale
  // 这个 URL 上跑的是 OCR 工具，且三者都不在 toolMeta 里 ⇒ 不进 /tools 目录、
  // 不进 sitemap、没有任何入站内链。现统一交给 app/tools/[tool] 动态段渲染
  // （自带 canonical + JSON-LD + 正文区块 + 相关工具内链）。
  "image-upscale": {
    title: "Image Upscaler",
    desc: "Enlarge images 2x or 4x with AI or instant canvas scaling",
    icon: "🔍",
    category: CATEGORIES.image,
    stars: 5,
    seoTitle: "Image Upscaler Free — Enlarge Images 2x or 4x, No Login",
    seoDesc: "Free image upscaler online. Enlarge JPG, PNG and WebP photos 2x or 4x with AI super-resolution or canvas scaling. No login, no upload, no signup.",
    seoKeywords: [
      "image upscaler online free",
      "upscale image without losing quality",
      "enlarge image online free",
      "ai image upscaler free",
      "increase image resolution online",
      "4x image upscaler free",
      "free photo enlarger no signup",
      "upscale image browser based",
      "make image bigger online free",
      "super resolution image online",
      "upscale anime image free",
      "image resolution enhancer free",
      "2x image upscaler online",
      "enlarge photo for printing",
      "low resolution image fix online",
      "free image upscaler without watermark",
      "image upscaler no watermark free",
      "upscale image no login no watermark",
    ],
    description: "<p>Enlarge a small image to 2x or 4x its original size. <strong>Fast mode</strong> runs entirely on your device with multi-step canvas scaling and an unsharp-mask pass — instant, and it never touches the network. <strong>AI modes</strong> run a Swin2SR super-resolution network inside your browser to reconstruct plausible detail instead of just averaging neighbouring pixels, which is what you want for a low-resolution photo or a screenshot that has to be printed.</p><p>The two modes do different jobs. Canvas scaling is right for screenshots, icons, charts and flat-colour graphics, where edges stay crisp and invented detail would only make things worse. The AI model is right for photographs, scanned artwork and images that were heavily downsized, where texture can genuinely be recovered. Nothing is uploaded in either mode — the only network request is the one-time model download.</p>",
    howToUse: [
      { heading: "Upload your image", text: "Drag in a JPG, PNG or WebP, or click to browse. The original pixel dimensions are shown straight away." },
      { heading: "Pick an upscale factor", text: "2x is fast and safe for most images; 4x is meant for small sources. The projected output size is displayed before you start." },
      { heading: "Choose a quality mode", text: "Fast (no download) for screenshots and graphics, Photo (AI 4x) for real photographs, Artwork (AI 2x) for line art and illustrations." },
      { heading: "Compare and download", text: "The original and the result are shown side by side. Download the PNG and keep the original as a fallback." },
    ],
    useCases: [
      { title: "Printing a small photo", text: "A 500 px image prints soft at any real size. Upscaling it to 2000 px gives it enough pixels to look acceptable on paper." },
      { title: "Rescuing an old or low-res scan", text: "Scanned photos and exports from old software are usually far below modern screen resolutions. AI upscaling recovers more usable texture than plain resizing." },
      { title: "Preparing assets for a retina display", text: "A 1x asset looks blurry on a 2x screen. Upscaling the source is often faster than tracking down or re-exporting the original." },
    ],
    faq: [
      { q: "Is upscaling the same as increasing resolution?", a: "No. Resolution is a pixel count; upscaling is the operation that increases it. Pixels are invented either way — interpolation averages neighbours, while the AI model predicts what plausible detail would look like. That is why AI output looks sharper on photos and can look worse on flat graphics with hard edges." },
      { q: "Can I really enlarge an image without losing quality?", a: "You cannot create detail that was never captured. What upscaling avoids is the muddy, smeared look of naive stretching: edges stay defined and texture looks plausible. For a genuinely detailed large print, a higher-resolution original is always better." },
      { q: "Should I use AI mode or fast mode?", a: "Use AI mode for photographs, scans and heavily compressed images. Use fast mode for screenshots, icons, UI mockups, charts and flat-colour illustrations — those have no real texture to recover, and the canvas path is instant with nothing to download." },
      { q: "Is my image uploaded to a server?", a: "No. Both modes run in your browser. The AI model weights are fetched once from huggingface.co and cached; your image itself is never sent anywhere." },
      { q: "Why is the output PNG so large?", a: "PNG is lossless, so a 4x upscale of a 3000 px photo becomes a 12000 px file that can run to hundreds of megabytes. If you only need it for the web, convert to JPG or WebP afterwards with the image converter." },
      { q: "Does it work on anime and line art?", a: "Yes — the artwork model is trained on illustration-style data, so it preserves line weight and flat colour better than the photographic model does." },
      { q: "Do I need an account or login to use this?", a: "No. There is no login, no signup, no email address and no page limit — open the page and start upscaling. Nothing is stored on an account because there is no account. The only thing the AI mode downloads is the model weights, once, and they are cached in your browser." },
      { q: "Is the upscaled image watermarked? Is this upscaler free without watermark?", a: "No watermark, no logo, no corner tag, in either mode — the downloaded PNG is exactly the upscaled pixels. There is also nothing to pay for: no account, no credit card, no trial that expires into a paid plan, and no page limit. Many upscalers online are watermarked or paywalled precisely because upscaling costs them GPU time; this one runs the work on your own device, so there is no cost to pass on and no reason to mark the result." },
    ],
    relatedTools: ["image-compress", "image-convert", "image-crop", "ai-watermark-remover"],
  },

  "ocr-text": {
    title: "OCR Text Extractor",
    desc: "Extract text from images and screenshots",
    icon: "📝",
    category: CATEGORIES.image,
    stars: 5,
    seoTitle: "Free OCR Online — Extract Text from Images & Screenshots",
    seoDesc: "Free OCR online. Extract text from images, screenshots and scanned pages in your browser. 100+ languages, no upload, no account, no watermark.",
    seoKeywords: [
      "ocr online free",
      "extract text from image",
      "image to text converter free",
      "screenshot to text",
      "free ocr no signup",
      "ocr browser based no upload",
      "jpg to text converter online",
      "scanned document to text",
      "photo to text free",
      "online ocr 100 languages",
      "extract text from screenshot free",
      "no upload ocr tool",
      "free ocr software online",
      "convert image to editable text",
    ],
    description: "<p>Turn a screenshot, a photographed page or a scanned document into selectable, copyable text. Recognition runs in your browser, so the image is never uploaded — which matters when the page you are transcribing is a contract, an invoice or an identity document that should not be emailed to an unknown service.</p><p>OCR is not magic: accuracy depends on resolution, contrast, and how much the page is rotated or skewed. A clean 300 dpi scan is near-perfect. A photo taken at an angle in poor light will need correction, and handwriting remains unreliable in every OCR tool on the market. Proofread numbers and names against the original before you rely on the output.</p>",
    howToUse: [
      { heading: "Upload an image", text: "Drop in a JPG, PNG, WebP or a screenshot. Straight-on, higher-resolution images produce noticeably better results." },
      { heading: "Choose the language", text: "Select the language of the text in the image. Choosing the wrong language is the single most common cause of garbled output." },
      { heading: "Run the extraction", text: "Recognition runs on your device and returns the text with progress shown as it works." },
      { heading: "Copy or download", text: "Copy the text straight to your clipboard, or download it as a plain .txt file." },
    ],
    useCases: [
      { title: "Digitising a printed document", text: "Get a page of a printed contract, invoice or report into an editor without retyping it line by line." },
      { title: "Copying text out of a screenshot", text: "Error messages, code and tables inside screenshots are not selectable. OCR turns them into text you can search, paste and diff." },
      { title: "Translating a photo of text", text: "Extract the text first and translate the result — that gives far better output than trying to translate the image itself." },
    ],
    faq: [
      { q: "How accurate is free online OCR?", a: "High for clean print, screenshots and 300 dpi scans. Noticeably lower for handwriting, stylised fonts, low light, angled shots, and dense tables with rules and borders. Always proofread numbers and proper nouns against the source." },
      { q: "Is my image uploaded to a server?", a: "No. Recognition happens on your device, so the image never reaches a server. That is a deliberate design choice: the documents people most often need to OCR — IDs, invoices, contracts — are exactly the ones they should not be handing to an unknown third party." },
      { q: "What image quality do I need?", a: "Around 300 dpi equivalent: straight, evenly lit, and filling most of the frame. Crop away the desk around the page first — stray background is a common cause of spurious characters creeping into the output." },
      { q: "Can it read handwriting?", a: "Poorly and unpredictably. Even paid OCR services struggle with running handwriting, and there is no free tool that solves it. Handwritten notes are still the one category where retyping is usually faster." },
      { q: "Is it free, and do I need an account?", a: "It is free, with no account, no page limit and no watermark. Because your own device does the work, there is no per-page server cost to charge for." },
      { q: "Can it read text from a PDF?", a: "Export the PDF pages as images first, then run them through this tool. A PDF that already contains a text layer does not need OCR at all — you can copy from it directly." },
    ],
    relatedTools: ["image-upscale", "text-translator", "image-convert", "image-compress"],
  },

  "ai-image-editor": {
    title: "AI Image Editor",
    desc: "Edit photos and remove backgrounds in the browser",
    icon: "🎨",
    category: CATEGORIES.image,
    stars: 5,
    seoTitle: "AI Image Editor Free — Edit Photos & Remove Backgrounds Online",
    seoDesc: "Free AI image editor online. Remove backgrounds, then adjust brightness, contrast, saturation and filters in your browser. No upload, no signup.",
    seoKeywords: [
      "ai image editor free",
      "online photo editor no signup",
      "remove background free online",
      "image editor browser based",
      "free photo retouching online",
      "adjust brightness contrast online",
      "background remover free no watermark",
      "edit photo without uploading",
      "free image editing tool online",
      "ai photo editor online free",
      "change exposure saturation online",
      "blur background photo online",
      "rotate and crop image free",
    ],
    description: "<p>An editor for the jobs people actually open a photo editor to do: cut the subject out of its background, then fix exposure, contrast, saturation, blur and orientation until it looks right. Every operation runs on your device, so there is no upload, no size limit, no queue and no account required.</p><p>The adjustment sliders and filters are plain canvas operations, which is why they are instant and non-destructive: move a value, see the result, change your mind. Background removal uses a segmentation model that runs locally, so it keeps working after the first load even without a connection.</p>",
    howToUse: [
      { heading: "Open an image", text: "Drop in a JPG, PNG or WebP. Nothing is uploaded — the file is read directly from your device." },
      { heading: "Adjust the basics", text: "Use the sliders for brightness, contrast, saturation and exposure. The preview updates live as you drag." },
      { heading: "Remove the background or apply a filter", text: "Segmentation runs locally and can replace the background with a solid colour; filters and blur apply on top of your adjustments." },
      { heading: "Export the result", text: "Download as PNG when you need transparency, or JPG/WebP for a smaller file." },
    ],
    useCases: [
      { title: "Clean product photos", text: "Cut a product out of a cluttered background and drop it on a plain one for a listing or catalogue." },
      { title: "Profile pictures and ID photos", text: "Replace a busy background with a solid colour, then crop to a standard portrait size." },
      { title: "Rescuing an underexposed photo", text: "Lift an image that came out too dark or too washed out without installing desktop software." },
    ],
    faq: [
      { q: "Is this image editor really free?", a: "Yes — no account, no watermark and no charge for exporting. The processing cost lands on your own device, so there is no per-image cost to pass on to you." },
      { q: "Do I have to upload my photo?", a: "No. The file is opened and edited in the browser. That matters for ID photos, documents and pictures of other people, which is why this editor is built local-first rather than cloud-first." },
      { q: "Will background removal be perfect?", a: "Not always. Clean edges against a contrasting background come out well. Hair, fur, glass, transparent objects and motion blur are intrinsically hard for any segmentation model, free or paid, and usually need a manual touch-up." },
      { q: "What formats can I export?", a: "PNG when you need transparency after removing a background, and JPG or WebP when you want a smaller file. Converting to WebP is usually the biggest saving." },
      { q: "Does it work on a phone?", a: "Yes, in any modern mobile browser. The sliders are simply easier to control accurately on a larger screen." },
      { q: "Does it lower the image quality?", a: "Adjustments are applied to the full-resolution pixels, not a preview, so exported files keep the original dimensions. Re-encoding to JPG is lossy — export PNG when quality matters more than size." },
    ],
    relatedTools: ["image-color-adjust", "image-crop", "ai-watermark-remover", "id-photo"],
  },

  // ==================== P0-5 Video Studio (local, WebCodecs) ====================
  "video-studio": {
    title: "Video Studio",
    desc: "Trim, rotate, crop, resize, mute, convert and extract frames locally",
    icon: "🎞️",
    badge: "Studio",
    category: CATEGORIES.converter,
    seoTitle: "Video Studio Free — Trim, Rotate, Crop & Convert Video Online",
    seoDesc: "Free video studio in your browser. Trim, rotate, flip, crop, resize, mute, convert MP4/WebM and extract frames. No upload or watermark.",
    seoKeywords: [
      "video editor online free no upload",
      "trim video online browser free",
      "rotate video online free local",
      "crop video online no upload",
      "remove audio from video free online",
      "change video frame rate online free",
      "extract frames from video online free",
      "convert mp4 to webm browser free",
    ],
    description: "A local video workbench powered by WebCodecs. Trim a clip, rotate or flip it, crop to a region, resize, change frame rate, remove audio, convert between MP4 and WebM, or extract a grid of thumbnails. Preview the result before downloading. Everything is processed in your browser — no upload, no account.",
    howToUse: [
      { heading: "Load a video", text: "Choose or drop an MP4, MOV, WebM, MKV or AVI file. Its dimensions and duration are read locally." },
      { heading: "Pick an operation", text: "Use the tabs for Trim, Rotate, Flip, Crop, Resize, Frame rate, Mute or Convert, then choose the output format." },
      { heading: "Apply and preview", text: "Processing happens in your browser via WebCodecs. The result appears in the preview player." },
      { heading: "Extract frames or download", text: "Grab 4/8/12 evenly spaced thumbnail frames, or download the processed video." },
    ],
    useCases: [
      { title: "Quick edits", text: "Cut the start/end off a clip, fix a sideways recording, or crop out borders without installing software." },
      { title: "Platform prep", text: "Resize or re-encode a video to MP4/WebM for upload, and strip audio when it is not needed." },
      { title: "Frame grabbing", text: "Extract a contact sheet of frames to preview a clip or pick a thumbnail." },
    ],
    faq: [
      { q: "Is my video uploaded?", a: "No. Decoding, editing and encoding all happen in your browser with WebCodecs. Nothing is uploaded." },
      { q: "Which browsers work?", a: "Chrome/Edge 94+, Safari 16.4+ and Firefox 130+ support the required WebCodecs APIs. The tool tells you clearly if your browser cannot run it." },
      { q: "What is the output format?", a: "You can choose MP4 or WebM. Audio is re-encoded unless you pick Mute, which discards it entirely." },
      { q: "Are frame thumbnails full resolution?", a: "No. Frames are extracted at reduced resolution so a grid can be shown quickly. Downloaded thumbnails are JPEGs at that reduced size." },
      { q: "Is there a file size limit?", a: "No server limit, but very large files can exhaust your browser's memory. Files above 500 MB get a warning." },
    ],
    relatedTools: ["video-compress", "create-gif", "audio-studio", "pdf-workbench", "subtitle-converter", "screen-recorder"],
  },

  "video-compress": {
    title: "Video Compressor",
    desc: "Shrink MP4, MOV, WebM and MKV videos in the browser",
    icon: "🎬",
    category: CATEGORIES.converter,
    stars: 5,
    seoTitle: "Video Compressor Free — Compress MP4, MOV & WebM Online",
    seoDesc: "Free video compressor online. Shrink MP4, MOV, WebM and MKV files in your browser. No upload, no watermark, no server-side file size limit.",
    seoKeywords: [
      "compress video online free",
      "video compressor no upload",
      "reduce video file size",
      "mp4 compressor free online",
      "compress video for whatsapp",
      "reduce video size for email",
      "free video compressor no watermark",
      "compress mov to mp4 online",
      "shrink video file size browser",
      "video compressor no signup",
      "compress video without uploading",
      "reduce 4k video size online",
      "compress screen recording free",
    ],
    description: "<p>Shrink a video before you send, upload or archive it. Re-encoding happens on your device using the browser's native WebCodecs encoders, so unlike most online compressors the file is never uploaded — no 100 MB cap, no waiting in a server queue, and no copy of your video left on someone else's disk.</p><p>How much you save depends entirely on what you feed it. A 4K phone clip capped at 720p typically shrinks to a fraction of its size. A video that was already compressed hard — a 15 MB one-minute MP4 from a social platform — will barely move, because the data was squeezed once already. No tool can honestly promise more than that, so this one tells you when the re-encode came out larger instead of handing you a worse file quietly.</p>",
    howToUse: [
      { heading: "Upload a video", text: "Drop in an MP4, MOV, WebM, MKV or AVI file. It is read directly from your device and stays there." },
      { heading: "Pick a compression level", text: "Smallest file caps the long edge at 1280 px, Balanced at 1920 px, and Best quality keeps the original resolution." },
      { heading: "Choose the output format", text: "MP4 (H.264) plays almost everywhere; WebM (VP9) is usually smaller but less compatible with older editors." },
      { heading: "Preview and download", text: "Play the result in the page before saving it. If the file got bigger, keep the original — the tool will say so." },
    ],
    useCases: [
      { title: "Email and messaging limits", text: "Attachments are usually capped at 10-25 MB. Compressing is the difference between sending the clip and sending a link." },
      { title: "Freeing up phone storage", text: "Screen recordings and long clips are both the biggest files people keep and the ones that compress best." },
      { title: "Fitting a platform's upload cap", text: "Re-encode down to the limit locally rather than letting the platform crush the quality for you with unknown settings." },
    ],
    faq: [
      { q: "Why is my compressed video bigger than the original?", a: "Because it was already efficiently encoded. Re-encoding a previously compressed file adds container and encoder overhead while losing quality, so it can grow. Use the Smallest file preset, or keep the original — this tool warns you when that happens instead of quietly returning a worse file." },
      { q: "Is there a file size limit?", a: "Only your device's memory. Because nothing is uploaded there is no server-side cap, but files well over 500 MB can exhaust memory in a browser tab, so shorter clips are safer." },
      { q: "Is my video uploaded to a server?", a: "No. Both demuxing and encoding happen inside the page using WebCodecs. You can verify it yourself: open the browser network panel and you will see no upload of your file." },
      { q: "Which browsers are supported?", a: "Anything with WebCodecs: Chrome and Edge 94+, Safari 16.4+, Firefox 130+. On older browsers the encoder is unavailable and the page will tell you rather than failing silently." },
      { q: "Does compressing reduce quality?", a: "Lossy compression always does. The aim is to remove what viewers will not notice — excess resolution, excess bitrate, excess audio quality. Start with Balanced and only go lower if the file is still too large." },
      { q: "How long does it take?", a: "Roughly real-time or faster on a modern machine, and it scales with resolution rather than file size. A 60-second 1080p clip usually finishes in under a minute, and you can watch progress throughout." },
    ],
    relatedTools: ["media-downloader", "image-compress", "image-convert", "pdf-tools"],
  },

  // ==================== 2026-09-22 接线：仓库里已写好但从未挂上的组件 ====================
  // 背景：这 7 个组件（AsciiArtTool/BarcodeTool/ColorPickerTool/JsonValidatorTool/
  // CsvToTsvTool/ChangeCsvSeparatorTool/MarkdownTool）一直躺在 components/tools/ 里，
  // 既没进 componentLoaders、也没被任何静态页 import ⇒ 用户永远看不到。
  // 另有 7 个同名组件（ReverseTool/SortTool/…）是 List* 系列的旧版重复实现、1 个坏桩
  // （CreateGifTool 内容竟是找重复图片）、1 个需 props 的子组件（image-compare）、
  // 1 个与 unix-to-date 重复的 TimestampTool —— 这些**故意不接**，接上就是重复内容页。
  // 校验脚本：`pnpm audit:pages`。
  "ascii-art": {
    title: "ASCII Art Generator",
    desc: "Turn text into ASCII art banners with 6 fonts",
    icon: "🔤",
    category: CATEGORIES.generator,
    seoTitle: "ASCII Art Generator Free — Text to ASCII Banner Online",
    seoDesc: "Free ASCII art generator online. Turn text into ASCII banners with 6 fonts — Standard, Ghost, Slant, Bubble, Banner and Big. Copy or download.",
    seoKeywords: [
      "ascii art generator online free",
      "text to ascii art",
      "ascii banner generator",
      "figlet online",
      "ascii text generator free",
      "convert text to ascii",
      "ascii font generator",
      "big text generator ascii",
      "ascii art maker no signup",
      "bubble text generator ascii",
      "ascii art for readme",
      "terminal banner text generator",
    ],
    description: "<p>Convert a word or a short phrase into a block of ASCII art you can paste anywhere plain text is allowed — a README, a terminal banner, a code comment header, a chat message. Six FIGlet fonts ship with it (Standard, Ghost, Slant, Bubble, Banner and Big), and the result updates as you type, so you can try a word against every font in a few seconds.</p><p>ASCII art is a deliberately low-tech format: it needs no image hosting, no fonts to install, and no renderer. That is exactly why it still turns up in places where images will not: <em>README</em> headers, MOTD banners on servers, build logs, and old-school signature blocks. Keep the input short — a single word or two lines works; long sentences wrap into an unreadable mess in most fonts.</p>",
    howToUse: [
      { heading: "Type your text", text: "Enter a word or short phrase. One or two words gives the cleanest result in most fonts." },
      { heading: "Pick a font", text: "Switch between Standard, Ghost, Slant, Bubble, Banner and Big. The preview regenerates instantly." },
      { heading: "Copy the output", text: "Copy the ASCII art to your clipboard and paste it wherever you need it." },
      { heading: "Keep it narrow", text: "Most fonts are designed around roughly 80 characters of width — shorter input stays legible when pasted." },
    ],
    useCases: [
      { title: "README and doc headers", text: "Give a repository or an internal document a header that renders identically in every Markdown viewer and terminal." },
      { title: "Terminal banners", text: "Drop a project name into a shell startup script or a login MOTD, where an image cannot be displayed." },
      { title: "Code comment blocks", text: "Mark the start of a major section in a long source file so it is findable when scrolling quickly." },
    ],
    faq: [
      { q: "What is ASCII art actually used for?", a: "Anywhere plain text is the only format available: README headers, server MOTD banners, build-log separators, comment blocks, and chat or forum posts that do not accept images." },
      { q: "Why does long text look wrong?", a: "Each character maps to a block of letters, so width multiplies fast. A 60-character sentence in Big becomes hundreds of columns wide and wraps unpredictably. Keep input to a word or two." },
      { q: "Is the output editable?", a: "Yes — it is plain text made of ordinary characters. You can trim, align or recolour it in any editor, unlike a screenshot of stylised text." },
      { q: "Does it work with non-Latin characters?", a: "Mostly not. FIGlet fonts are built from a fixed ASCII character set, so accented letters and CJK input generally render as blanks or fall back to a default glyph." },
      { q: "Is my text sent anywhere?", a: "No. The font rendering runs in your browser and the text never leaves your device." },
    ],
    relatedTools: ["barcode", "qrcode", "text-formatter", "random-string"],
  },

  "barcode": {
    title: "Barcode Generator",
    desc: "Generate CODE128, EAN-13 and UPC-A barcodes as SVG or PNG",
    icon: "|||",
    category: CATEGORIES.generator,
    seoTitle: "Barcode Generator Free — Create CODE128, EAN-13 & UPC-A Online",
    seoDesc: "Free barcode generator online. Create CODE128, EAN-13, UPC-A and more as SVG or PNG, with adjustable width, height and text. No signup.",
    seoKeywords: [
      "barcode generator online free",
      "code128 barcode generator",
      "ean-13 barcode generator",
      "upc-a barcode free",
      "create barcode png",
      "barcode svg generator",
      "free barcode maker no signup",
      "barcode generator for product labels",
      "generate barcode from number online",
      "barcode image download free",
      "code39 barcode generator",
      "itf-14 barcode generator",
    ],
    description: "<p>Generate a barcode from any number or string and download it as SVG or PNG. Pick the symbology that matches what will scan it — CODE128 for general alphanumeric data, EAN-13 and UPC-A for retail products, CODE39 and ITF-14 for logistics and cartons — and set the bar width, height and whether the human-readable value is printed underneath.</p><p>The two output formats have different jobs. <strong>SVG</strong> is vector: it stays razor-sharp at any print size, so it is the right choice for a label that will be physically printed. <strong>PNG</strong> is easier to drop into software that does not accept vectors. Either way the barcode is drawn in your browser from the data you typed — nothing is uploaded, and there is no watermark or registration.</p>",
    howToUse: [
      { heading: "Enter the value", text: "Type the number or text to encode. Retail formats such as EAN-13 require an exact digit count." },
      { heading: "Choose the symbology", text: "CODE128 handles most alphanumeric data; use EAN-13 or UPC-A for products that will be scanned at a till." },
      { heading: "Adjust size and text", text: "Set bar width, bar height and whether the value is shown underneath. Wider bars survive cheaper scanners and rougher printing." },
      { heading: "Download SVG or PNG", text: "Use SVG for anything that will be printed, PNG when the target software needs a raster image." },
    ],
    useCases: [
      { title: "Product labels", text: "Generate an EAN-13 or UPC-A code for a retail item and drop the SVG straight into a label layout." },
      { title: "Inventory and asset tags", text: "Encode serial numbers as CODE128 for warehouse scanners and equipment labels." },
      { title: "Shipping cartons", text: "ITF-14 is the standard for corrugated outer cases where a smaller code would not survive handling." },
    ],
    faq: [
      { q: "Which barcode format should I use?", a: "CODE128 for general data such as serial numbers and internal codes. EAN-13 or UPC-A for retail products — those formats carry a fixed number of digits and include a check digit. CODE39 for legacy industrial systems, ITF-14 for shipping cartons." },
      { q: "Why does my EAN-13 code say it is invalid?", a: "EAN-13 takes exactly 12 digits plus a check digit, and UPC-A takes exactly 11 plus a check digit. Too few or too many digits is the usual cause. Use CODE128 if your value is not a pure retail number." },
      { q: "Will it scan when printed?", a: "Print at 100% scale without resizing the image afterwards. Bars that are scaled down by a word processor or squeezed by a label printer are the most common reason a correct barcode will not scan." },
      { q: "What bar width should I pick?", a: "For normal laser or phone scanners, 2 px is a good default. Increase it for small labels, low-resolution printers, or codes that will be scanned from a distance." },
      { q: "Is there a watermark or limit?", a: "No watermark, no account and no limit on how many codes you generate — the drawing happens in your browser, so there is no server cost to meter." },
      { q: "Is my data uploaded?", a: "No. The barcode is rendered locally and the value never leaves your device, which matters when the numbers are internal product or asset IDs." },
    ],
    relatedTools: ["qrcode", "ascii-art", "color-picker", "random-string"],
  },

  "color-picker": {
    title: "Color Picker",
    desc: "Pick a color and copy it as HEX, RGB or HSL",
    icon: "🎨",
    category: CATEGORIES.utility,
    seoTitle: "Color Picker Online Free — HEX, RGB & HSL Converter",
    seoDesc: "Free color picker online. Pick any color and copy it as HEX, RGB or HSL instantly, plus a random color generator. No upload, no signup.",
    seoKeywords: [
      "color picker online free",
      "hex color picker",
      "rgb to hex converter",
      "hsl color picker online",
      "random color generator",
      "color code picker free",
      "pick color and copy hex",
      "html color picker online",
      "color converter hex rgb hsl",
      "eyedropper tool online free",
    ],
    description: "<p>Choose a color and get its code in the three formats you actually paste into code: HEX for CSS and design tools, RGB for canvas work and legacy properties, and HSL when you need to reason about lightness and saturation rather than raw channels. All three update live as you move the picker, and each is one click from your clipboard.</p><p>The converter runs in both directions — type or paste a value you already have and read off the other two representations. HEX and RGB are the same numbers in different bases; HSL is the one that maps to how people describe colour, which is why it is the format to reach for when you need \"the same blue, but lighter\" rather than a new hex value guessed by eye.</p>",
    howToUse: [
      { heading: "Pick a color", text: "Use the picker or type a HEX value directly. All three notations update instantly." },
      { heading: "Read every format", text: "HEX, RGB and HSL are shown side by side, so you can copy the one your codebase uses." },
      { heading: "Copy with one click", text: "Each value has its own copy button and confirms what was copied." },
      { heading: "Generate a random color", text: "Use the refresh button when you need a starting point and only care that it is different." },
    ],
    useCases: [
      { title: "Matching a brand color", text: "Convert the hex from a brand guide into RGB or HSL for a target that expects those formats." },
      { title: "Building a palette", text: "Generate random colors as a starting point, then adjust lightness in HSL to build a consistent scale." },
      { title: "Reading a color off a value", text: "Paste a hex you found in a stylesheet to see what it actually looks like before using it." },
    ],
    faq: [
      { q: "What is the difference between HEX, RGB and HSL?", a: "They describe the same color in different ways. HEX and RGB are raw channel values in different bases. HSL describes hue, saturation and lightness, which matches how people talk about color — that is what you want when adjusting rather than specifying." },
      { q: "Why is my converted HSL slightly off?", a: "HSL is a lossy round-trip through integer rounding. Converting hex to HSL and back can shift a channel by one, which is invisible on screen but will not be byte-identical in a diff." },
      { q: "Can I pick a color from an image or the screen?", a: "Not in this tool — browser tabs cannot read pixels outside their own document. Use your operating system's eyedropper for that, then paste the value here to convert it." },
      { q: "What does the 8-digit hex with an extra pair mean?", a: "The last two digits are the alpha channel — opacity. This picker outputs opaque 6-digit hex; add alpha manually or use rgba() when you need transparency." },
      { q: "Is anything sent to a server?", a: "No. The conversion is arithmetic done in your browser, and nothing is stored or transmitted." },
    ],
    guideSlug: "color-picker",
    relatedTools: ["image-color-palette", "image-color-adjust", "barcode", "qrcode", "color-converter"],
  },

  "json-validator": {
    title: "JSON Validator",
    desc: "Validate JSON syntax and inspect its structure",
    icon: "✅",
    category: CATEGORIES.json,
    seoTitle: "JSON Validator Free — Check JSON Syntax & Find Errors Online",
    seoDesc: "Free JSON validator online. Check JSON syntax, see the exact parse error, and inspect type, size and keys. Runs in your browser, nothing uploaded.",
    seoKeywords: [
      "json validator online free",
      "json syntax checker",
      "validate json online",
      "json error finder",
      "check json validity",
      "json lint online free",
      "json parser online",
      "json format check no upload",
      "find error in json file",
      "json structure inspector",
    ],
    description: "<p>Paste a JSON document and find out immediately whether it parses — and if it does not, what the parser objected to and where. Alongside the verdict you get the structural facts that are tedious to count by hand: the root type, the serialised size, the number of top-level keys or array items, and the key names themselves for small objects.</p><p>The validation runs against the browser's own JSON parser, which is the same strict grammar every JSON tool follows — no trailing commas, no comments, no single-quoted strings, and every key must be double-quoted. That strictness is the point: a file that this accepts will load in your application, and a file it rejects will fail there too. Since the document is parsed locally, pasting a config with credentials or tokens in it does not send those values anywhere.</p>",
    howToUse: [
      { heading: "Paste your JSON", text: "Paste the document, or a fragment you are unsure about. Nothing is uploaded — it is parsed in the page." },
      { heading: "Validate", text: "The result tells you whether it parses, and if not, the parser's error message with the offending position." },
      { heading: "Inspect the structure", text: "For valid input you also get the root type, size in characters, and key or item counts." },
      { heading: "Fix and re-check", text: "Edit the input and validate again. Most failures are a trailing comma, an unquoted key, or a single-quoted string." },
    ],
    useCases: [
      { title: "Debugging a config file", text: "A settings file that will not load usually has a syntax error one line before the reported position — validate to find it without restarting the app." },
      { title: "Checking API responses", text: "Confirm that a payload is valid JSON before blaming the endpoint for a parse failure in your client code." },
      { title: "Reviewing a hand-edited data file", text: "Trailing commas are the most common way a carefully edited JSON file breaks. One paste catches them all." },
    ],
    faq: [
      { q: "Why is my JSON invalid when it looks fine?", a: "The usual causes, in order of frequency: a trailing comma after the last item, a key without double quotes, a single-quoted string, a comment (JSON has none), or a missing brace. The reported position often points just past the real problem, so check the line before it too." },
      { q: "Does it validate against a JSON Schema?", a: "No. This checks that the document is syntactically valid JSON, which is a different question from whether it matches an expected shape. Syntax first: a file that fails here will fail in every consumer." },
      { q: "Is there a size limit?", a: "Only your browser's memory. Validation is done by the native parser, which is fast, but pasting a multi-megabyte document into a text box is limited by the browser rather than the tool." },
      { q: "Is my JSON uploaded?", a: "No. It is parsed in the page, so nothing is transmitted. That matters when validating a config containing API keys, tokens or connection strings." },
      { q: "How is this different from a JSON formatter?", a: "They answer different questions. This tool tells you whether the document is valid and describes its shape; the formatter pretty-prints an already-valid document so you can read it." },
    ],
    relatedTools: ["json-formatter", "sort-json", "json-comparison", "csv-json"],
  },

  "csv-to-tsv": {
    title: "CSV to TSV Converter",
    desc: "Convert comma-separated data to tab-separated values",
    icon: "⇥",
    category: CATEGORIES.converter,
    seoTitle: "CSV to TSV Converter Free — Convert Comma to Tab Separated Online",
    seoDesc: "Free CSV to TSV converter online. Convert comma-separated data to tab-separated values with quoted-field support. Browser-based, no upload.",
    seoKeywords: [
      "csv to tsv converter",
      "convert csv to tab separated",
      "csv to tsv online free",
      "comma to tab delimiter converter",
      "tsv converter online",
      "csv delimiter converter free",
      "convert csv for spreadsheet paste",
      "csv to tabs online",
      "tab separated values converter",
      "csv to tsv no upload",
    ],
    description: "<p>Convert comma-separated data into tab-separated data. TSV is the more robust format of the two: commas appear inside real-world values constantly — addresses, names, amounts — while literal tab characters essentially never do, so a TSV file needs far less quoting and survives a round trip through a spreadsheet with fewer surprises.</p><p>The parser is quote-aware rather than splitting on every comma it sees. A field like <code>\"Smith, John\"</code> stays one field and comes out with the surrounding quotes removed, which is what makes a naive comma-split produce extra columns. Line endings are normalised too, so a file exported from Windows and one from macOS behave identically. Conversion happens in the page — nothing is uploaded.</p>",
    howToUse: [
      { heading: "Paste your CSV", text: "Paste the comma-separated rows. The header row, if any, is treated like any other row." },
      { heading: "Convert", text: "Each row is split on commas with quoted fields respected, then joined with tab characters." },
      { heading: "Copy the result", text: "Copy the TSV output and paste it directly into a spreadsheet, which splits it into columns automatically." },
      { heading: "Check quoted fields", text: "Fields wrapped in double quotes survive intact even when they contain a comma — that is the case a plain search-and-replace gets wrong." },
    ],
    useCases: [
      { title: "Pasting into a spreadsheet", text: "Paste TSV into Excel or Google Sheets and it lands in columns with no import dialog and no delimiter question." },
      { title: "Fixing a mangled export", text: "When a CSV with quoted commas imported as too many columns, converting to TSV first is usually the quickest repair." },
      { title: "Preparing data for a database load", text: "Many bulk loaders default to tab-delimited input because it avoids most quoting ambiguity." },
    ],
    faq: [
      { q: "Why convert CSV to TSV at all?", a: "Tabs are far less likely than commas to appear inside real data, so TSV needs quoting much less often and is less prone to being mis-split on the next import. It is a pragmatic robustness choice, not a format upgrade." },
      { q: "What happens to quoted fields?", a: "A field wrapped in double quotes is kept as one field, the quotes are stripped, and `\"\"` inside it becomes a literal quote — the RFC 4180 convention. This is the specific case a naive comma split gets wrong." },
      { q: "Why is my output missing blank lines?", a: "Rows that are empty or only whitespace are dropped, since they are almost always artefacts of a trailing newline or a copy-paste. If blank rows are meaningful data, remove them after conversion instead." },
      { q: "Can it handle a different delimiter on the way in?", a: "This tool converts from comma specifically. For semicolon, pipe or arbitrary delimiters use the CSV separator converter instead." },
      { q: "Is my data uploaded?", a: "No. The conversion runs in the page, so the file never reaches a server — relevant for exports containing customer records or financial data." },
    ],
    relatedTools: ["change-csv-separator", "csv-to-json", "tsv-to-json", "csv-json"],
  },

  "change-csv-separator": {
    title: "Change CSV Separator",
    desc: "Switch between comma, semicolon, tab and pipe delimiters",
    icon: "⇄",
    category: CATEGORIES.converter,
    seoTitle: "CSV Separator Converter Free — Change Delimiter to Semicolon, Tab or Pipe",
    seoDesc: "Free CSV separator converter online. Switch between comma, semicolon, tab and pipe delimiters instantly, with quoted fields preserved. No upload.",
    seoKeywords: [
      "change csv separator online",
      "csv delimiter converter",
      "comma to semicolon csv converter",
      "semicolon delimited to comma",
      "pipe delimited converter",
      "change csv delimiter free",
      "csv to semicolon online",
      "convert tab delimited to comma",
      "csv separator changer no upload",
      "european csv semicolon to comma",
    ],
    description: "<p>Change the delimiter in a delimited text file: comma to semicolon, semicolon to comma, tab to pipe, or any other combination of the four common separators. This is the fix for the single most common spreadsheet annoyance — a file that opens with every row crammed into one column, because it was written with a delimiter your locale does not expect.</p><p>European Excel is the usual culprit: it writes semicolons as the field separator because the comma is already the decimal separator in those locales, so the same export that opens correctly in one country lands in one column in another. Switching the delimiter makes the file importable again without changing any of the data. Quoted fields are respected, both before and after the change, and the work is done in your browser.</p>",
    howToUse: [
      { heading: "Paste the file contents", text: "Paste the delimited text. Copy straight from the file or open it in a text editor first." },
      { heading: "Choose the current delimiter", text: "Set the input delimiter to whatever the file actually uses — comma, semicolon, tab or pipe." },
      { heading: "Choose the target delimiter", text: "Pick what the destination program expects. Excel in a European locale usually wants a semicolon." },
      { heading: "Copy the result", text: "Copy the converted text back into your file or paste it directly into the target program." },
    ],
    useCases: [
      { title: "Opening a European CSV in US Excel", text: "A semicolon-delimited export from a European system opens as one column in a US locale. Convert to comma first." },
      { title: "Feeding a strict importer", text: "Some bulk-import tools accept only one delimiter. Convert rather than reformatting the data by hand." },
      { title: "Preparing pipe-delimited data", text: "Convert to the pipe-delimited format some ETL pipelines and legacy systems expect." },
    ],
    faq: [
      { q: "Why does my CSV open in a single column?", a: "The file uses a delimiter your spreadsheet is not expecting. The classic case is a semicolon-delimited export from a European locale opened in a US locale, where the comma is both the field separator and (elsewhere) a decimal point. Change the delimiter here and it imports correctly." },
      { q: "Which delimiter should I convert to?", a: "Match what the destination expects. Excel in most European locales wants a semicolon; most US tools and database loaders expect a comma; tab is the safest for pasting into a spreadsheet without an import dialog." },
      { q: "Are quoted fields handled?", a: "Yes, on both sides. A quoted field containing the original delimiter stays one field, and quotes are re-applied on output only when a field would otherwise be ambiguous." },
      { q: "Are the spaces around fields trimmed?", a: "No — field contents are preserved as-is. Only the surrounding double quotes are removed where they were purely structural, so values are not silently altered." },
      { q: "Is my data sent to a server?", a: "No. Everything happens in the page, which matters for exports containing customer names, addresses or payment references." },
    ],
    relatedTools: ["csv-to-tsv", "csv-to-json", "insert-csv-column", "swap-csv-columns"],
  },

  "markdown": {
    title: "Markdown Editor",
    desc: "Write Markdown with live preview and GFM support",
    icon: "📄",
    category: CATEGORIES.text,
    seoTitle: "Markdown Editor Online Free — Live Preview & GFM Support",
    seoDesc: "Free online Markdown editor with live preview. Write GFM tables, task lists and code blocks, then copy the source or download as .md. No signup.",
    seoKeywords: [
      "markdown editor online free",
      "markdown preview online",
      "gfm editor online",
      "write markdown online",
      "markdown live preview tool",
      "markdown to readme editor",
      "online markdown editor no signup",
      "github flavored markdown editor",
      "markdown table generator online",
      "edit md file in browser",
    ],
    description: "<p>A Markdown editor with a live preview beside it, so you see the rendered result as you type rather than after a commit or a push. It supports GitHub Flavored Markdown — tables, task lists, strikethrough, fenced code blocks — which is the dialect almost every README, issue and wiki actually uses, and the one most basic previewers leave out.</p><p>The source pane is a real code editor with Markdown syntax highlighting, so headings, links and code fences are visually distinct while you write. When you are done, copy the source for a pull request or download it as a <code>.md</code> file. Everything is local: your document is never uploaded, which is the reason to prefer this over a web editor that stores your drafts on someone else's server.</p>",
    howToUse: [
      { heading: "Start typing", text: "Write Markdown in the source pane. A sample document loads first so you can see the supported syntax." },
      { heading: "Watch the preview", text: "The rendered output updates as you type, including tables, task lists and code blocks." },
      { heading: "Copy or download", text: "Copy the Markdown source straight into a README or issue, or download it as a .md file." },
      { heading: "Check GFM details", text: "Task lists need `- [x]` syntax and tables need a header separator row; if something does not render, that is usually why." },
    ],
    useCases: [
      { title: "Writing a README", text: "Draft documentation with a preview that matches how GitHub will actually render it, tables and task lists included." },
      { title: "Preparing a pull request description", text: "Get the formatting right before submitting, instead of editing and refreshing the rendered view on the host." },
      { title: "Drafting release notes", text: "Write structured notes with headings and bullets, then paste the source wherever your changelog lives." },
    ],
    faq: [
      { q: "What is the difference between Markdown and GFM?", a: "GitHub Flavored Markdown is a superset that adds tables, task lists, strikethrough and autolinked URLs. Plain Markdown ignores all of those. This editor implements GFM, which is what GitHub, most wikis and most static site generators accept." },
      { q: "Why is my table not rendering?", a: "A GFM table needs a header row, then a separator row of dashes, then the body rows — and all three need matching pipe characters. A missing separator row is the usual cause." },
      { q: "Does it support footnotes or math?", a: "Not by default. Footnotes and LaTeX are extensions beyond GFM and are not part of the CommonMark or GFM specifications, so portability suffers when you use them." },
      { q: "Is my document saved or uploaded?", a: "Neither. The editor keeps the text in the page only, so a refresh loses it and nothing is sent to a server. Download the .md file if you want to keep a copy." },
      { q: "Can I use it offline?", a: "Once the page and its editor component have loaded, yes — there is no round trip per keystroke, because the preview is rendered locally." },
      { q: "Will the output look the same everywhere?", a: "For the GFM subset, essentially yes. Different renderers style headings and code blocks differently, but the structure — headings, lists, tables, code — is stable, which is the point of writing in Markdown." },
    ],
    relatedTools: ["html-formatter", "text-formatter", "case-converter", "mermaid"],
  },

  "image-compress": {
    title: "Image Compressor",
    desc: "Compress images with quality control",
    icon: "🗜️",
    category: CATEGORIES.image,
    seoTitle: "Image Compressor to 100KB — Compress Image to Exact Size Free",
    seoDesc: "Compress image to an exact file size — 100 KB, 200 KB, 500 KB, 1 MB. Also free JPG/PNG/WebP quality compression. Runs in your browser, no upload.",
    seoKeywords: [
        "image compressor online free",
        "compress image to 100kb",
        "compress image to exact size",
        "image compressor to 100kb",
        "compress photo to 100kb online",
        "compress image under 100kb",
        "reduce image file size to 100kb",
        "jpg compressor to 100kb",
        "compress image to 1mb",
        "compress image online",
        "reduce image file size",
        "jpg compressor free",
        "png compressor online",
        "webp compression free",
        "image optimization tool",
        "compress image for web",
        "image compressor browser based",
        "compress images for website",
        "reduce image size for email",
        "jpg quality reducer online",
        "png file size reducer free"
      ],
    description: "Reduce image file size to whatever limit you are actually up against. Two modes: an adjustable quality slider, and an exact target size — enter 100 KB, 200 KB, 500 KB or 1 MB and the quality is lowered automatically until the file fits. Supports JPG, PNG, WebP and AVIF input. Shows before/after file size. Nothing is uploaded.",
    howToUse: [
      { heading: "Upload an image", text: "Drag and drop an image (JPG, PNG, WebP, AVIF) or click to browse." },
      { heading: "Pick a mode", text: "Use the quality slider when you just want a smaller file. Use 'Compress to exact size' when an upload form enforces a hard limit such as 100 KB — enter the limit and the quality is tuned automatically." },
      { heading: "Preview and compare", text: "See before/after file size and visual quality comparison." },
      { heading: "Download", text: "Download the compressed image. Keep the original as a backup." },
    ],
    useCases: [
      { title: "Meeting an upload limit", text: "Government, banking and social platforms routinely reject anything over 100 KB or 500 KB. Enter the limit and get a file that passes." },
      { title: "Web performance", text: "Compress images before uploading to your website to improve page load speed." },
      { title: "Email attachments", text: "Reduce image file sizes to stay within email attachment limits (usually 10-25 MB)." },
      { title: "Mobile app optimization", text: "Compress images for mobile apps to reduce app bundle size and data usage." },
    ],
    faq: [
      { q: "How do I compress an image to exactly 100 KB?", a: "Upload the file, switch to 'Compress to exact size', and set the target to 100 KB. The compressor runs a binary search over the JPEG quality value and stops at the highest quality whose output still fits under your limit, so you get the best-looking file that passes. If the dimensions are too large to reach the target even at minimum quality, the tool tells you so — in that case resizing is the only way down." },
      { q: "Can I compress an image under a specific size like 50 KB or 200 KB?", a: "Yes. Any target between 20 KB and 2000 KB can be set with the slider. Common limits are 100 KB for government and banking upload forms, 200-500 KB for social media, and 1 MB for email." },
      { q: "Why can't my image reach a very small target size like 50 KB?", a: "Because resolution, not compression, is what sets the floor. A 4000x3000 photo contains far more detail than 50 KB can describe. Resize the image to roughly half its width and the target becomes reachable — resolution reduction removes real data, quality reduction only re-encodes what is already there." },
      { q: "What quality setting should I use for JPG?", a: "80-85 is a good balance between file size and visual quality. Below 70, artifacts become noticeable. If you have a hard size limit, use the exact-size mode instead of guessing a quality value." },
      { q: "How much smaller will my images get?", a: "It depends heavily on the source. A photo straight from a camera, or a screenshot saved as PNG, often shrinks to a fraction of its original size. A JPEG that has already been compressed saves much less — re-encoding it at a lower quality only helps so far before visible damage sets in." },
      { q: "Are my images uploaded to a server?", a: "No. Compression runs locally in your browser using the canvas API, so the file never leaves your device — nothing is uploaded, queued or stored." },
      { q: "What settings should I use for images on a website?", a: "Resize to the largest size your layout actually displays before compressing — downscaling usually saves more than compression alone does. Then compress to the highest quality at which you stop seeing a difference, typically around 80 for JPEG. Do it on your machine rather than on every request, so the bytes are already small before they reach your server." },
      { q: "Is WebP always smaller than JPG?", a: "Yes, for the same visual quality, WebP is typically 25-35% smaller. But not all browsers support WebP (very old Safari/Chrome)." },
      { q: "Should I compress PNG?", a: "PNG is lossless. Compression reduces the color palette (lossy) or re-compresses with Zlib (lossless). For photos, convert to JPG/WebP for better compression." },
      { q: "Is the image compressor free, and do I need an account?", a: "It is free, with no account, no sign-up and no watermark. Because compression happens in your browser there is no server queue and no per-file charge." },
    ],
    guideSlug: "image-compress",
    relatedTools: ["image-resize", "image-convert", "image-strip-metadata"],
  },

  "ai-watermark-remover": {
    title: "AI Watermark Remover",
    desc: "Remove Gemini AI image watermarks in browser",
    icon: "🧹",
    category: CATEGORIES.image,
    stars: 4,
    seoTitle: "AI Watermark Remover — Remove Gemini/Jimeng Free",
    // 🔴 不要写 "Supports JPG, PNG, WebP"：client.tsx:343 输出固定为
    // toDataURL("image/png")，可accept 的是任意 image/*，但**导出只有 PNG**。
    // 对用户可见的格式承诺必须与实现一致。
    seoDesc: "Remove visible watermarks from Gemini, Doubao, Jimeng and Tongyi AI images. Reverse alpha blending, 100% client-side, exports PNG. Free.",
    seoKeywords: [
      // Gemini core
      "remove Gemini watermark free",
      "Gemini AI watermark remover online",
      "remove Gemini star logo",
      "Gemini image watermark eraser",
      "Gemini AI logo remover free",
      "remove Gemini watermark online no signup",
      "Gemini watermark removal tool free",
      "how to remove Gemini AI watermark",
      "Gemini generated image watermark remover",
      // Doubao / Jimeng
      "remove Doubao watermark free",
      "Doubao AI watermark remover online",
      "remove Jimeng watermark",
      "Jimeng AI watermark remover free",
      "Doubao image watermark eraser",
      "Jimeng watermark removal tool",
      "remove ByteDance AI watermark",
      // Tongyi / Wenxin
      "remove Tongyi watermark free",
      "Tongyi AI watermark remover online",
      "remove Wenxin watermark",
      "Wenxin AI watermark remover free",
      "Tongyi image watermark eraser",
      "Wenxin watermark removal tool",
      "remove Alibaba AI watermark",
      "remove Baidu AI watermark",
      // Generic AI watermark
      "remove AI image watermark free",
      "AI image watermark remover online",
      "AI generated image watermark removal",
      "remove watermark from AI image free",
      "AI watermark eraser free no signup",
      "free AI watermark remover browser based",
      "remove AI watermark from image online",
      "AI image watermark removal tool free",
      "how to remove AI image watermark",
      "best free AI watermark remover",
      // Leonardo / others
      "remove Leonardo AI watermark",
      "Leonardo AI watermark remover free",
      "remove AI art watermark free",
      // Use case long-tail
      "clean AI generated image for presentation",
      "remove AI watermark before printing",
      "AI image watermark remover no blur",
      "lossless AI watermark removal free",
      "remove AI watermark without losing quality",
      // Language / region
      "AI watermark remover free online tool",
      "free online AI watermark eraser no registration",
      "browser based AI watermark remover free",
    ],
    description: "Remove visible watermarks from Gemini AI-generated images. Uses mathematically precise reverse alpha blending for lossless removal. Works entirely in your browser — no images are uploaded to any server. Exports PNG.",
    howToUse: [
      { heading: "Upload a Gemini image", text: "Drag and drop a Gemini-generated image (with the visible star watermark in the bottom-right corner) or click to browse." },
      { heading: "Auto-detect & remove", text: "The tool automatically detects the watermark position and size, then applies reverse alpha blending to restore the original pixels." },
      { heading: "Preview & download", text: "Compare before/after in the preview. Download the cleaned image in PNG or JPG format." },
    ],
    useCases: [
      { title: "Personal use of Gemini images", text: "Remove watermarks from Gemini-generated images for personal projects, presentations, or social media (check Google's Terms of Service)." },
      { title: "Social media prep", text: "Clean up a Gemini image before posting it, so the watermark is not the first thing viewers notice." },
      { title: "Learning & experimentation", text: "Understand how AI watermarking works by seeing the removal process in action." },
    ],
    faq: [
      { q: "What watermarks can this tool remove?", a: "This tool specifically removes the visible Gemini AI star watermark (bottom-right corner). It does not remove invisible watermarks like SynthID, or watermarks from other AI tools (DALL-E, Midjourney, etc.)." },
      { q: "Is the removal lossless?", a: "Yes. The tool uses reverse alpha blending — the mathematical inverse of how Gemini adds the watermark. When the watermark alpha map is accurately reconstructed, the original pixel values are recovered exactly." },
      { q: "Is this legal?", a: "Removing watermarks may violate Google's Terms of Service. This tool is provided for educational and personal use only. Do not use removed-watermark images for commercial purposes without permission." },
      { q: "Are my images uploaded to a server?", a: "No. All processing happens entirely in your browser. Your images never leave your device." },
    ],
    relatedTools: ["image-compress", "image-convert", "image-strip-metadata"],
  },

  "media-downloader": {
    title: "Media Downloader",
    desc: "Download videos from Bilibili, Douyin, TikTok, Instagram",
    icon: "📥",
    category: CATEGORIES.image,
    stars: 4,
    seoTitle: "Free Media Downloader — Download Videos from Bilibili, Douyin, TikTok, Instagram",
    seoDesc: "Free media downloader for Bilibili, Douyin, TikTok, Instagram, Xiaohongshu, WeChat and Weibo. Watermark-free, no signup required.",
    seoKeywords: [
      // Core keywords
      "free media downloader",
      "video downloader online",
      "download video free no signup",
      // Platform specific
      "download bilibili video",
      "download douyin video",
      "download tiktok video",
      "download instagram video",
      "download xiaohongshu",
      "download wechat video",
      "download weibo video",
      "download twitter video",
      "download youtube video",
      "download reddit video",
      // Platform names
      "bilibili downloader",
      "douyin downloader",
      "tiktok downloader",
      "instagram reel downloader",
      "xiaohongshu video downloader",
      "weibo video downloader",
      // Features
      "no watermark video download",
      "watermark free download",
      "video download no watermark",
      "extract audio from video",
      "download audio from video",
      // Long-tail
      "social media video downloader",
      "download from multiple platforms",
      "free video grabber",
      "online video saver",
      "save video from any website",
      "video downloader browser based",
      "no registration video download",
      "download video without account",
      // Chinese keywords
      "哔哩哔哩下载",
      "抖音视频下载",
      "小红书下载",
      "微博视频下载",
      "微信视频下载",
      "TikTok下载",
      "Instagram下载",
      "免费下载视频",
      "无水印下载",
    ],
    description: "Free online media downloader supporting 20+ platforms including Bilibili, Douyin, TikTok, Instagram, Xiaohongshu, WeChat, Weibo, X (Twitter), YouTube, and more. Paste the link, parse, and download video, audio, or images. No signup required.",
    howToUse: [
      { heading: "Copy the video link", text: "Copy the video link from Bilibili, Douyin, TikTok, Instagram, or any supported platform." },
      { heading: "Paste and parse", text: "Paste the link into the input box and click Parse. The tool will automatically detect the platform." },
      { heading: "Download", text: "Choose to download video, audio, or images. Click the download button to save to your device." },
    ],
    useCases: [
      { title: "Save videos offline", text: "Download videos from social media platforms to watch offline without internet connection." },
      { title: "Extract audio content", text: "Extract audio from music videos, podcasts, or voice content for audio-only playback." },
      { title: "Download image posts", text: "Save image collections from Instagram, Xiaohongshu, and other visual platforms." },
    ],
    faq: [
      { q: "Is this media downloader free?", a: "Yes, completely free. No signup, no registration, no payment required." },
      { q: "Do downloaded videos have watermarks?", a: "We attempt to download without platform watermarks where possible. Availability depends on the source platform." },
      { q: "What platforms are supported?", a: "20+ platforms including Bilibili, Douyin, TikTok, Instagram, Xiaohongshu, WeChat, Weibo, X (Twitter), YouTube, Pinterest, Reddit, Twitch, Vimeo, and more." },
      { q: "Can I download private or restricted content?", a: "No. Our downloader only works with publicly accessible content." },
      { q: "Is downloading videos legal?", a: "Download for personal use is generally acceptable. Please respect copyright and intellectual property rights." },
    ],
    relatedTools: ["image-upscale", "image-compress", "ai-watermark-remover"],
  },

  "image-convert": {
    title: "Image Converter",
    desc: "Convert between JPEG, PNG, WebP, GIF, BMP",
    icon: "🔄",
    category: CATEGORIES.image,
    seoTitle: "Image Converter — Convert JPG, PNG, WebP, GIF, BMP Online Free",
    // 🔴 文案必须与 client.tsx 的 `type Format` 联合类型一致：
    //   "image/jpeg" | "image/png" | "image/webp" | "image/gif" | "image/bmp"
    // 曾回填成「AVIF、SVG」，但组件 FORMAT map 只有这 5 种 ⇒ 对用户可见的虚假宣称。
    // AVIF/SVG 的能力在专门的 /c/heic-to-png、/c/svg-to-png 等页面，不在这里承诺。
    seoDesc: "Convert JPG, PNG, WebP, GIF and BMP images in your browser. Change format, rename extension, no upload and no signup required.",
    seoKeywords: [
        "image converter online free",
        "convert image online",
        "jpg to png converter",
        "png to jpg converter",
        "webp converter free",
        "image format converter",
        "free image converter no signup",
        "convert image to webp",
        "image format converter online free",
        "image file converter free",
        "convert png to jpg online",
        "free online image converter",
        "image converter browser based",
        "convert image format free",
        "gif to jpg converter online",
        "bmp to png converter free",
        "convert image for web",
        "jpg to webp converter free",
        "png to webp converter online"
      ],
    description: "Convert images between JPG, PNG, WebP, GIF and BMP. Supports quality settings for lossy formats, and transparency preservation for PNG/WebP. Conversion runs entirely in your browser using the canvas API — images are never uploaded to a server.",
    howToUse: [
      { heading: "Upload images", text: "Drag and drop one or multiple images (JPG, PNG, WebP, GIF or BMP)." },
      { heading: "Choose output format", text: "Select the target format: JPG, PNG, WebP or BMP." },
      { heading: "Set options", text: "For lossy formats (JPG, WebP) set the quality level. PNG output keeps transparency." },
      { heading: "Convert and download", text: "Click Convert, then download the results." },
    ],
    useCases: [
      { title: "Web migration", text: "Convert site images from PNG to WebP for better compression and faster loading." },
      { title: "Print preparation", text: "Convert WebP images, which some print workflows don't accept, into high-quality JPG." },
      { title: "App store assets", text: "Convert images to PNG (required by iOS App Store and Google Play Store)." },
    ],
    faq: [
      { q: "What format should I use for my website?", a: "WebP for photos (best compression). PNG for logos/icons with transparency. AVIF is even better but has limited browser support (check caniuse.com/avif)." },
      { q: "Does converting JPG→PNG improve quality?", a: "No. JPG is lossy. Converting to PNG preserves the compressed JPG quality (artifacts included) but doesn't improve it. PNG is best for images that were created as PNG originally." },
      { q: "Is AVIF ready for production use?", a: "AVIF has ~90% browser support (all modern browsers except very old ones). Provide WebP as fallback." },
    
      { q: "Are my images uploaded when I convert them?", a: "No. Conversion runs in your browser using the canvas API — the image never leaves your device, and nothing is sent to a server." },],
    relatedTools: ["image-compress", "image-resize", "png-to-svg"],
  },

  "image-rotate": {
    title: "Image Rotator",
    desc: "Rotate images by any angle",
    icon: "↪️",
    category: CATEGORIES.image,
    seoTitle: "Image Rotator Free — Online Tool",
    seoDesc: "Free image rotator online tool. Rotate images by any angle. Processed on our servers, no signup required.",
    seoKeywords: [
        "image rotator online free tool",
        "rotate image online free tool",
        "free image rotator browser based",
        "rotate PNG JPG online free tool",
        "online photo rotator free tool",
        "free online image rotation tool",
        "image rotator no signup free online",
        "rotate image 90 180 online free tool",
        "free browser based image rotator",
        "flip image online free tool"
      ],
    description: "Rotate images by exact angle (0-360°) or use preset rotations (90°, 180°, 270°). Supports auto-rotate based on EXIF orientation (fixes sideways photos from cameras and phones). Server-side processing with Sharp.",
    howToUse: [
      { heading: "Upload an image", text: "Drag and drop an image or click to browse." },
      { heading: "Set rotation angle", text: "Enter angle in degrees (e.g., 45 for diagonal tilt) or use preset buttons (90°, 180°, 270°)." },
      { heading: "Auto-rotate from EXIF (optional)", text: "Toggle 'Auto-rotate from EXIF' to fix sideways photos automatically." },
      { heading: "Rotate and download", text: "Click Rotate. Download the result." },
    ],
    useCases: [
      { title: "Fix sideways photos", text: "Auto-rotate photos that appear sideways due to EXIF orientation metadata." },
      { title: "Creative design", text: "Rotate images by non-90° angles for creative layout designs." },
      { title: "Scanned document correction", text: "Rotate scanned pages that were fed upside-down into the scanner." },
    ],
    faq: [
      { q: "What is EXIF orientation?", a: "Cameras and phones record which way the device was held when taking a photo. EXIF orientation tag tells viewers to rotate the image. Some viewers ignore it, causing sideways photos." },
      { q: "Does rotating reduce image quality?", a: "Rotating by 90°/180°/270° is lossless (just rearranges pixels). Rotating by arbitrary angles requires resampling and may slightly reduce quality." },
      { q: "Can I rotate multiple images at once?", a: "Batch rotation is a planned feature. Currently, rotate images one at a time." },
    
      { q: "Does rotating an image upload it to your server?", a: "Yes. Rotation runs on our servers, so the file is uploaded to generate the result. It is processed in memory and is not saved afterwards." },],
    relatedTools: ["image-crop", "image-resize", "image-color-adjust"],
  },

  "image-color-palette": {
    title: "Color Palette",
    desc: "Extract dominant colors from any image",
    icon: "🎨",
    category: CATEGORIES.image,
    seoTitle: "Color Palette Free — Online Tool",
    seoDesc: "Free color palette online tool. Extract dominant colors from any image. Processed on our servers, no signup required.",
    seoKeywords: [
        "color palette generator from image online free",
        "extract colors from image online free",
        "free color palette browser based tool",
        "image color palette online free tool",
        "online color extractor from image free",
        "free online color palette generator",
        "color palette no signup free online tool",
        "extract color scheme from image online free",
        "free browser based color palette tool",
        "image color analyzer online free tool"
      ],
    description: "Extract the dominant color palette from any image using K-means clustering. Get HEX, RGB, and HSL values for each color. Visualize the palette and copy values for use in CSS, design tools, or brand guidelines. Essential for brand color extraction and design inspiration.",
    howToUse: [
      { heading: "Upload an image", text: "Drag and drop an image or click to browse." },
      { heading: "Set palette size", text: "Choose how many dominant colors to extract (3, 5, 8, 16, or 32)." },
      { heading: "View palette", text: "Dominant colors are displayed as swatches with HEX, RGB, and HSL values." },
      { heading: "Copy colors", text: "Click any color to copy its HEX code. Or copy the entire palette as a CSS custom properties block." },
    ],
    useCases: [
      { title: "Brand color extraction", text: "Upload a logo or brand asset to extract the official color palette." },
      { title: "Design inspiration", text: "Upload photos from nature, architecture, or art to extract beautiful color palettes for your designs." },
      { title: "Website theming", text: "Extract a color palette from a hero image to use as your website's accent colors." },
    ],
    faq: [
      { q: "How does color extraction work?", a: "We use K-means clustering to group similar pixels by color, then find the center of each cluster. This gives the most visually dominant colors." },
      { q: "Can I extract colors from a specific region?", a: "Not currently. The entire image is analyzed. Crop the image first if you want region-specific colors." },
      { q: "What format are the color values in?", a: "HEX (#FF5733), RGB (255, 87, 51), and HSL (11°, 100%, 60%). All three are shown for each color." },
    
      { q: "Is the image I upload for colour extraction kept?", a: "No. The image is sent to our server to run the colour extraction, then discarded — nothing is written to disk or kept after the request finishes." },],
    relatedTools: ["color-picker", "image-border", "svg-editor"],
  },

  "image-favicon": {
    title: "Favicon Generator",
    desc: "Generate favicon from any image",
    icon: "🖼️",
    category: CATEGORIES.image,
    seoTitle: "Favicon Generator Free — Online Tool",
    seoDesc: "Free favicon generator online tool. Generate favicon from any image. Processed on our servers, no signup required.",
    seoKeywords: [
        "favicon generator online free tool",
        "create favicon online free tool",
        "free favicon generator browser based",
        "generate favicon from image online free",
        "online favicon maker free tool",
        "free online favicon generator tool",
        "favicon generator no signup free online",
        "create website favicon online free tool",
        "free browser based favicon maker",
        "favicon generator 64x64 online free tool"
      ],
    description: "Generate favicon.ico files from any image. Auto-resizes to 16×16, 32×32, 48×48, and 64×64 pixels. Supports transparency and produces a multi-size .ico file compatible with all browsers. Also exports individual PNG sizes for Apple touch icons and Android Chrome icons.",
    howToUse: [
      { heading: "Upload an image", text: "Use a square image (PNG with transparency works best). The tool will crop to square if needed." },
      { heading: "Preview favicon", text: "Preview how the favicon looks at 16×16, 32×32, and 64×64 pixels." },
      { heading: "Generate and download", text: "Click Generate. Download favicon.ico plus optional PNG sizes for Apple/Android." },
    ],
    useCases: [
      { title: "Website branding", text: "Generate a favicon from your logo for your website's browser tab icon." },
      { title: "App icon creation", text: "Create favicon and touch icons from a single source image for your web app manifest." },
      { title: "Browser tab optimization", text: "Ensure your site stands out in users' browser tab bars with a recognizable icon." },
    ],
    faq: [
      { q: "What image format should I use as input?", a: "PNG with transparent background works best. SVG also works (it will be rasterized). JPG works but transparency will be lost." },
      { q: "What sizes are included in the .ico file?", a: "16×16, 32×32, 48×48, and 64×64 pixels. Browsers automatically pick the best size." },
      { q: "Do I also need Apple touch icons?", a: "Yes, for iOS home screen bookmarks. The tool can export 180×180 and 192×192 PNGs for this purpose." },
    
      { q: "Do you keep the source image I upload?", a: "No. The upload is needed because favicon generation runs server-side, but the file exists only for the duration of the request and is not stored." },],
    relatedTools: ["image-resize", "image-crop", "image-color-palette"],
  },

  "image-strip-metadata": {
    title: "Strip Metadata",
    desc: "Remove EXIF and metadata from images",
    icon: "🧹",
    category: CATEGORIES.image,
    seoTitle: "Strip Metadata Free — Online Tool",
    seoDesc: "Free strip metadata online tool. Remove EXIF and metadata from images. Processed on our servers, no signup required.",
    seoKeywords: ['strip metadata online free', 'free strip metadata tool', 'strip metadata no signup', 'online strip metadata browser', 'Craftisle strip metadata'],
    description: "Remove all metadata (EXIF, GPS location, camera model, creation date, software info) from images before sharing them online. Protects your privacy by stripping location data and device info. Supports JPG, PNG, WebP, TIFF, and AVIF.",
    howToUse: [
      { heading: "Upload an image", text: "Drag and drop an image or click to browse. JPG, PNG, WebP, TIFF, AVIF are supported." },
      { heading: "View current metadata (optional)", text: "Toggle 'Show metadata' to see what info is currently embedded." },
      { heading: "Strip metadata", text: "Click Strip. A clean copy of the image is generated without any metadata." },
      { heading: "Download", text: "Download the cleaned image. The original (with metadata) is not modified." },
    ],
    useCases: [
      { title: "Privacy protection", text: "Remove GPS location data from photos before sharing on social media." },
      { title: "File size reduction", text: "Metadata can add 10-50KB per image. Stripping it reduces file size slightly." },
      { title: "Professional sharing", text: "Remove camera model, lens info, and software details before sending photos to clients." },
    ],
    faq: [
      { q: "What metadata is removed?", a: "EXIF (camera settings, GPS), XMP (Adobe metadata), ICC color profiles (optional), and software-specific tags." },
      { q: "Does stripping metadata reduce image quality?", a: "No. The image pixels are untouched. Only the metadata blocks are removed. Quality is preserved." },
      { q: "Should I keep color profile (ICC) metadata?", a: "If you're printing, keep it. If you're displaying on the web, you can safely strip it (browsers ignore embedded ICC profiles and use sRGB)." },
    ],
    relatedTools: ["image-compress", "image-convert", "image-info"],
  },

  "image-info": {
    title: "Image Info",
    desc: "Read dimensions, format, and metadata",
    icon: "📋",
    category: CATEGORIES.image,
    seoTitle: "Image Info Free — Online Categories.Image Tool",
    seoDesc: "Free image info online tool. Read dimensions, format, and metadata. Processed on our servers, no signup required.",
    seoKeywords: [
        "image info viewer online free tool",
        "get image metadata online free tool",
        "free image info browser based tool",
        "view image EXIF online free tool",
        "online image properties viewer free tool",
        "free online image information tool",
        "image info no signup free online tool",
        "check image resolution online free tool",
        "free browser based image info viewer",
        "image dimension checker online free tool"
      ],
    description: "Read image properties: dimensions (width × height), file format, MIME type, file size, color space, EXIF metadata, and more. Supports JPG, PNG, WebP, AVIF, GIF, SVG, TIFF, BMP. Essential for verifying image assets before using them in production.",
    howToUse: [
      { heading: "Upload an image", text: "Drag and drop an image or click to browse." },
      { heading: "View image properties", text: "Dimensions, file size, format, color space, and EXIF metadata are displayed." },
      { heading: "Copy info (optional)", text: "Copy specific properties or the full info report as JSON." },
    ],
    useCases: [
      { title: "Pre-upload verification", text: "Check image dimensions and file size before uploading to a CMS with size limits." },
      { title: "SEO auditing", text: "Verify that images have reasonable file sizes and dimensions for web performance." },
      { title: "Debugging image issues", text: "Check if an image is truly transparent (PNG) or if the color space is correct (sRGB vs. Adobe RGB)." },
    ],
    faq: [
      { q: "What is the difference between dimensions and pixel count?", a: "Dimensions = width × height in pixels. Pixel count = width × height (total pixels). A 1920×1080 image has ~2 megapixels." },
      { q: "Why does my image look different on different devices?", a: "Color space mismatch. sRGB is the standard for web. Adobe RGB or ProPhoto RGB images may look desaturated on devices that don't support wide gamut." },
      { q: "Can I see GPS location from EXIF?", a: "Yes, if the photo was taken with a GPS-enabled camera/phone and geotagging was enabled. Use 'Strip Metadata' tool to remove it before sharing." },
    
      { q: "Does reading a file's metadata upload the file?", a: "Yes, the file is uploaded so the server can read its header. Nothing is retained — there is no storage layer in the request path." },],
    relatedTools: ["image-strip-metadata", "image-resize", "image-color-palette"],
  },

  "image-border": {
    title: "Image Border",
    desc: "Add colored borders to images",
    icon: "🖼️",
    category: CATEGORIES.image,
    seoTitle: "Image Border Free — Online Categories.Image Tool",
    seoDesc: "Free image border online tool. Add colored borders to images. Processed on our servers, no signup required.",
    seoKeywords: ['image border online free', 'free image border tool', 'image border no signup', 'online image border browser', 'Craftisle image border'],
    description: "Add customizable solid-color borders to images. Set border width (px), color (HEX or color picker), and padding between image and border. Supports round corners and shadow effects. Essential for product photos, social media posts, and framed screenshots.",
    howToUse: [
      { heading: "Upload an image", text: "Drag and drop an image or click to browse." },
      { heading: "Set border properties", text: "Choose border width (px), color (HEX or use color picker), and corner radius (for rounded corners)." },
      { heading: "Add padding (optional)", text: "Set padding between the image and the border for a mat/frame effect." },
      { heading: "Apply and download", text: "Click Apply. Preview and download the result." },
    ],
    useCases: [
      { title: "Product photos", text: "Add consistent borders to product images for e-commerce catalogs." },
      { title: "Social media posts", text: "Add branded color borders to images for Instagram, Pinterest, or Twitter." },
      { title: "Screenshot framing", text: "Add a border to screenshots to make them stand out in presentations." },
    ],
    faq: [
      { q: "Can I add a gradient border?", a: "Currently only solid color borders are supported. Gradient borders are a planned feature." },
      { q: "Does the border increase the image file size?", a: "Yes, slightly. The border is part of the image pixels. Expect a small file size increase." },
      { q: "Can I add different border widths per side?", a: "Currently uniform border width is applied to all sides. Asymmetric borders are a planned feature." },
    
      { q: "Are the images I add borders to uploaded?", a: "Yes — border rendering is server-side, so the image is uploaded. It is held in memory for that one request and not written anywhere." },],
    relatedTools: ["image-color-adjust", "image-watermark", "color-picker"],
  },

  "image-watermark": {
    title: "Watermark",
    desc: "Add text watermarks to images",
    icon: "©️",
    category: CATEGORIES.image,
    seoTitle: "Watermark Free — Online Categories.Image Tool",
    seoDesc: "Free watermark online tool. Add text watermarks to images. Processed on our servers, no signup required.",
    seoKeywords: [
        "image watermark adder online free tool",
        "add watermark to image online free",
        "free watermark browser based tool",
        "online photo watermark maker free tool",
        "watermark PNG JPG online free tool",
        "free online image watermark adder",
        "watermark no signup free online tool",
        "watermark images online free tool",
        "free browser based watermark tool",
        "custom text watermark image online free"
      ],
    description: "Add customizable text watermarks to images for copyright protection. Set text content, font, size, color, opacity, rotation angle, and position. Processes one image at a time. Essential for photographers, designers, and content creators protecting their work.",
    howToUse: [
      { heading: "Upload an image", text: "Drag and drop an image or click to browse." },
      { heading: "Set watermark text and style", text: "Type watermark text (e.g., © 2026 Your Name). Set font, size, color, and opacity." },
      { heading: "Position the watermark", text: "Choose position (corners, center, tile) and rotation angle (for diagonal watermark)." },
      { heading: "Apply and download", text: "Click Apply. Preview and download the watermarked image." },
    ],
    useCases: [
      { title: "Copyright protection", text: "Add © watermark to photos before sharing them online to deter unauthorized use." },
      { title: "Branding", text: "Add your company name or logo as a watermark to marketing materials." },
      { title: "Draft watermarking", text: "Mark preview images as 'DRAFT' or 'CONFIDENTIAL' before sharing with clients." },
    ],
    faq: [
      { q: "Is a watermark legally enforceable copyright?", a: "No. Watermarks deter casual theft but don't establish legal copyright (which is automatic upon creation in most countries). Use them as a deterrent, not a legal protection." },
      { q: "Can I remove a watermark from an image?", a: "Not perfectly. Watermark removal requires advanced image editing (Clone Stamp, Content-Aware Fill). It is always visible to some degree. Don't rely on watermarks alone for high-value content." },
      { q: "Can I use an image (logo) as watermark instead of text?", a: "Currently text-only. Image watermark (logo) is a planned feature." },
    
      { q: "Where does my image go when I add a watermark?", a: "It is uploaded to our server, watermarked, and returned. The copy is discarded once the response is sent; we do not keep a library of uploaded images." },],
    relatedTools: ["image-border", "image-color-adjust"],
  },

  "image-color-adjust": {
    title: "Color Adjust",
    desc: "Adjust brightness, contrast, saturation",
    icon: "🎚️",
    category: CATEGORIES.image,
    seoTitle: "Color Adjust Free — Online Categories.Image Tool",
    seoDesc: "Free color adjust online tool. Adjust brightness, contrast, saturation. Processed on our servers, no signup required.",
    seoKeywords: [
        "image color adjuster online free tool",
        "adjust image brightness online free tool",
        "free color adjust browser based tool",
        "online image contrast changer free tool",
        "tune image colors online free tool",
        "free online image color adjustment tool",
        "color adjust no signup free online tool",
        "edit image colors online free tool",
        "free browser based image color tool",
        "image saturation changer online free tool"
      ],
    description: "Adjust image brightness, contrast, saturation, hue, and sharpness with live preview. Supports auto-enhance (auto contrast + saturation) and preset filters (vintage, sepia, black & white, vivid). Essential for photo touch-ups before posting online.",
    howToUse: [
      { heading: "Upload an image", text: "Drag and drop an image or click to browse." },
      { heading: "Adjust sliders", text: "Use sliders for brightness, contrast, saturation, hue, and sharpness. Preview updates in real-time." },
      { heading: "Apply preset filter (optional)", text: "Choose from Vintage, Sepia, B&W, Vivid, Cool, or Warm presets." },
      { heading: "Apply and download", text: "Click Apply. Download the adjusted image." },
    ],
    useCases: [
      { title: "Social media photos", text: "Enhance photos before posting to Instagram, Twitter, or LinkedIn." },
      { title: "Product photography", text: "Adjust brightness and contrast of product photos for e-commerce." },
      { title: "Real estate photos", text: "Enhance interior/exterior shots for property listings." },
    ],
    faq: [
      { q: "Does this tool use AI enhancement?", a: "No. Adjustments are traditional image processing (histogram adjustment, convolution filters). AI enhancement is a planned feature." },
      { q: "What is the difference between saturation and vibrance?", a: "Saturation boosts all colors equally. Vibrance boosts muted colors more than already-saturated ones, preventing skin tones from looking unnatural." },
      { q: "Is my image data private?", a: "Images are processed server-side and deleted after processing. Not permanently stored." },
    ],
    relatedTools: ["image-compress", "image-border", "image-watermark"],
  },

  "id-photo": {
    title: "AI ID Photo Maker",
    desc: "Free AI-powered ID photo generator with background removal & size adjustment",
    icon: "📷",
    category: CATEGORIES.image,
    stars: 5,
    seoTitle: "Free AI ID Photo Maker Online — Passport/Visa Photo Generator",
    seoDesc: "Free AI ID photo maker online. Generate passport, visa, 1-inch and 2-inch photos with AI background removal and auto-crop. No signup, no watermark.",
    seoKeywords: [
      // Core
      "free id photo maker online",
      "ai passport photo generator free",
      "id photo background remover online",
      "free passport photo maker no upload",
      "1 inch photo maker online free",
      "2 inch photo maker online free",
      "visa photo generator free online",
      "ai id photo creator browser based",
      "free online id photo tool no signup",
      "passport photo size converter online",
      "id photo background change white blue red",
      "license photo maker online free",
      "digital photo id creator online free",
      "automatic passport photo cropping tool",
      "ai portrait matting id photo online free",
      "create id photo from selfie online free",
      "online id photo resizer background color",
      "free id photo download high resolution",
      // Passport specific
      "US passport photo maker free online",
      "UK passport photo generator free",
      "Schengen visa photo maker free",
      "Chinese passport photo generator free",
      "Indian passport photo maker free online",
      "Canadian passport photo generator free",
      "Australian passport photo maker free",
      "Japanese passport photo generator free",
      // Visa specific
      "US visa photo maker free online",
      "UK visa photo generator free",
      "Schengen visa photo maker free",
      "China visa photo generator free",
      "India visa photo maker free online",
      "passport photo for visa application free",
      // Use case long-tail
      "create passport photo at home free online",
      "take passport photo with phone free tool",
      "passport photo maker no watermark free",
      "ai powered id photo generator free online",
      "remove background from passport photo free",
      "change passport photo background to white free",
      "free online tool to make id photos",
      "professional id photo maker free no signup",
      "best free passport photo generator online 2024",
      "compliant passport photo maker free online",
      "free tool to create visa photos online",
      "digital passport photo maker free high quality",
    ],
    description: "Generate professional ID photos from any photo using AI-powered portrait matting. Automatically remove backgrounds, change to official colors (white, blue, red), and resize to standard dimensions (1-inch, 2-inch, passport, US visa, Schengen). All processing runs locally in your browser — your photos are never uploaded to any server. No signup, no watermark, unlimited use.",
    howToUse: [
      {
        heading: "Upload a photo",
        text: "Click or drag a front-facing photo onto the upload area. JPG or PNG format works best. A plain background gives the best results.",
      },
      {
        heading: "Select photo size",
        text: "Choose your required ID photo size: 1 Inch (25×35mm), 2 Inch (35×49mm), Passport (35×45mm), US Visa (51×51mm), UK/Schengen Visa (35×45mm).",
      },
      {
        heading: "Pick background color",
        text: "Select the required background color: White (most common), Blue, Red, Light Blue, or Light Gray. Most official documents require white or light blue.",
      },
      {
        heading: "Generate ID photo",
        text: "Click the Generate button. The AI model will automatically detect the person, remove the background, apply the new color, and crop to the exact dimensions.",
      },
      {
        heading: "Download result",
        text: "Preview both the original and generated ID photo side by side. Download as a high-quality JPG file ready for printing or digital submission.",
      },
    ],
    useCases: [
      {
        title: "Passport applications",
        text:
          "Generate compliant passport photos that meet official requirements (US, UK, EU, China, India, Canada, Australia, Japan, and 50+ countries). Save money on photo booth fees.",
      },
      {
        title: "Visa applications",
        text:
          "Create correctly sized photos for US visas, Schengen visas, UK visas, Chinese visas, Indian visas, and other international travel documents.",
      },
      {
        title: "Official documents & IDs",
        text:
          "Make ID photos for driver's licenses, employee badges, student IDs, exam registrations, membership cards, and other formal identification needs.",
      },
      {
        title: "Job applications & CVs",
        text:
          "Create professional headshot photos for resumes, CVs, LinkedIn profiles, and job application portals. First impressions matter.",
      },
      {
        title: "School & university forms",
        text:
          "Generate compliant ID photos for school applications, university admissions, student ID cards, and scholarship applications.",
      },
      {
        title: "Business cards & badges",
        text:
          "Create professional ID photos for company badges, business cards, conference name tags, and corporate directories.",
      },
      {
        title: "Online account profiles",
        text:
          "Make professional profile photos for Zoom, Teams, Google Workspace, and other online platforms. Look professional in virtual meetings.",
      },
    ],
    faq: [
      {
        q: "Is this ID photo maker really free?",
        a:
          "Yes, completely free. No signup required, no watermarks, no usage limits. You can generate as many ID photos as you need at zero cost.",
      },
      {
        q: "Are my photos uploaded to a server?",
        a:
          "No. All processing happens in your browser using AI models (ONNX/WebAssembly). Your photos never leave your device. This is more private than most online photo editors.",
      },
      {
        q: "What ID photo sizes are supported?",
        a:
          "We support 1-inch (25×35mm), 2-inch (35×49mm), Passport (35×45mm), US Visa (51×51mm), UK Visa (35×45mm), Schengen Visa (35×45mm), and custom dimensions. Covers 95% of global ID photo standards.",
      },
      {
        q: "Can I change the background color?",
        a:
          "Yes. Choose from White, Blue, Red, Light Blue, or Light Gray. White is the most common requirement for passports and visas worldwide.",
      },
      {
        q: "Do I need to install anything?",
        a:
          "No installation needed. The AI model (~25MB) downloads automatically on first use and is cached in your browser for subsequent visits.",
      },
      {
        q: "What type of photo should I upload?",
        a:
          "Use a front-facing photo with a neutral expression and even lighting. Plain backgrounds work best but aren't required — the AI will handle background removal. Avoid sunglasses and heavy shadows.",
      },
      {
        q: "Is the photo compliant with official requirements?",
        a:
          "The tool generates photos that meet standard size and background requirements for 50+ countries. However, we recommend checking your specific country's official photo guidelines before submitting.",
      },
      {
        q: "Can I print the downloaded photo?",
        a:
          "Yes. The downloaded JPG is high-resolution and suitable for printing at photo labs, drugstores (CVS, Walgreens), or home printers. Print at 300 DPI for best results.",
      },
    ],
    relatedTools: ["image-passport-photo", "image-resize", "image-convert", "remove-bg"],
  },

  "remove-bg": {
    title: "AI Background Remover",
    desc: "Free AI-powered background remover — remove image backgrounds instantly in your browser",
    icon: "✂️",
    category: CATEGORIES.image,
    stars: 5,
    seoTitle: "Free AI Background Remover Online — Remove Image Background Instantly",
    seoDesc: "Free AI background remover online. Remove image backgrounds automatically with AI. Download transparent PNG or replace the background color. No signup.",
    seoKeywords: [
      // Core
      "free background remover online",
      "ai remove background from image free",
      "remove bg online free no signup",
      "transparent png maker online free",
      "ai background eraser free online",
      "remove image background automatically free",
      "make image transparent online free",
      "free online background remover tool",
      "browser based background removal ai free",
      "remove background without uploading free",
      // Product photography
      "remove background for product photos free",
      "ecommerce product photo background remover free",
      "Amazon product photo background remover free",
      "Shopify product image background remover",
      "remove background from product photo online",
      "white background product photo maker free",
      // Portrait / Profile
      "remove background from portrait free online",
      "profile picture background remover free",
      "LinkedIn profile photo background remover",
      "passport photo background remover free",
      "remove background from selfie online free",
      "create transparent profile picture free",
      // Design
      "extract subject from image free online",
      "AI image segmentation free online tool",
      "remove background for graphic design free",
      "transparent PNG creator free online",
      "composite image background remover free",
      "free AI background remover no signup",
      "best free background remover online 2024",
      "remove bg free high quality online",
      "AI background removal tool free no watermark",
      "ISNet background remover free online",
      "ONNX background remover browser based free",
      // Long-tail
      "how to remove image background free online",
      "free tool to make image background transparent",
      "remove background from JPG PNG WebP free online",
      "AI powered background removal free no registration",
      "download transparent PNG after background removal free",
    ],
    description:
      "Remove backgrounds from any photo or image in seconds using AI-powered segmentation. The ISNet ML model runs entirely in your browser via ONNX Runtime — no server upload needed. Export results as transparent PNG (perfect for design work) or composite onto white/blue/red/green/black backgrounds for product photos and profile pictures.",
    howToUse: [
      {
        heading: "Upload an image",
        text: "Click or drag any image (JPG, PNG, WebP) onto the upload area. Works with portraits, products, objects, pets — anything with a distinguishable subject.",
      },
      {
        heading: "Choose output style",
        text: "Select Transparent PNG to get a clean cutout with alpha channel (ideal for graphic design), or pick a solid color background (white, blue, red, gray, green, black) for immediate use.",
      },
      {
        heading: "Select output format",
        text: "Choose PNG for lossless quality (recommended for transparent outputs) or WebP for smaller file sizes with near-identical visual quality.",
      },
      {
        heading: "Remove Background",
        text: "Click 'Remove Background'. The AI model (~5MB, downloaded once) segments the foreground from the background. Processing takes 2–5 seconds depending on image size.",
      },
      {
        heading: "Download result",
        text: "Preview original vs result side-by-side. Download the processed image instantly. No watermarks, no limits.",
      },
    ],
    useCases: [
      {
        title: "Product photos for e-commerce",
        text: "E-commerce sellers can remove busy backgrounds and replace with clean white or custom colors for Amazon, Shopify, Etsy, eBay, and Walmart listings. Increase sales with professional product photos.",
      },
      {
        title: "Profile pictures & avatars",
        text: "Create professional profile pics with transparent or solid backgrounds for LinkedIn, CVs, social media, Discord, and business cards. Stand out with a clean, professional look.",
      },
      {
        title: "Graphic design & marketing",
        text: "Extract subjects as transparent PNGs for compositing into designs, slides, marketing materials, flyers, and creative projects. No Photoshop needed.",
      },
      {
        title: "ID documents & passports",
        text: "Quickly strip backgrounds from photos taken anywhere and replace with official document colors (white, blue, red). Pair with our ID Photo Maker for full workflow.",
      },
      {
        title: "Pet photos & profiles",
        text: "Remove backgrounds from pet photos to create cute profile pics, holiday cards, or social media posts. Works great with dogs, cats, and other pets.",
      },
      {
        title: "Food photography",
        text: "Remove cluttered backgrounds from food photos and replace with clean white or solid colors for menus, delivery apps, and social media.",
      },
      {
        title: "Car & real estate photos",
        text: "Remove backgrounds from car photos or property images for listings, brochures, and marketing materials. Make your listings stand out.",
      },
    ],
    faq: [
      {
        q: "How does the AI background removal work?",
        a:
          "It uses the ISNet semantic segmentation model running on ONNX Runtime in your browser. The model identifies foreground objects (people, products, pets, etc.) pixel-by-pixel and separates them from the background. No data is sent to any server.",
      },
      {
        q: "Is it really free? Any limits?",
        a:
          "Completely free, no signup, no watermark, unlimited usage. The AI model downloads once (~5MB) and is cached locally for all future uses.",
      },
      {
        q: "What images work best?",
        a:
          "The AI works well with clear foreground subjects against any background — solid color, complex scenes, indoor/outdoor lighting. Results are best when the subject is well-lit and in focus. Very low-resolution or heavily compressed images may have edge artifacts.",
      },
      {
        q: "Can I get a transparent background?",
        a:
          "Yes. Select 'Transparent PNG' as the output style to get a clean cutout with alpha channel. Perfect for graphic design and compositing.",
      },
      {
        q: "What output formats are supported?",
        a:
          "PNG for lossless quality (recommended for transparent outputs) and WebP for smaller file sizes with near-identical visual quality.",
      },
      {
        q: "Are my images uploaded to a server?",
        a:
          "No. All processing happens 100% in your browser using the ONNX Runtime WebAssembly build. Your images never leave your device. This is the most private way to remove backgrounds.",
      },
      {
        q: "How long does processing take?",
        a:
          "Typically 2–5 seconds depending on image size and your device speed. The AI model (~5MB) downloads once and is cached for future use.",
      },
      {
        q: "Can I replace the background with a custom color?",
        a:
          "Yes. Choose from white, blue, red, gray, green, or black solid color backgrounds. The tool automatically composites the foreground onto your chosen color.",
      },
      {
        q: "How do I make a product photo with a clean white background?",
        a:
          "Remove the background first, then pick white as the replacement colour. The cutout keeps soft, antialiased edges, so the result composites cleanly onto white — without the jagged halo you get from a magic-wand selection in a general image editor.",
      },
      {
        q: "Can I use this to make a passport or ID photo?",
        a:
          "Removing the background is only the first step of an ID photo — you also need an exact crop size and head-to-frame ratio. Use the AI ID Photo Maker instead if you need a print-ready passport or visa photo; this tool is best for product shots, portraits and graphics.",
      },
    ],
    relatedTools: ["id-photo", "image-resize", "image-crop", "image-compress"],
  },

  "image-passport-photo": {
    title: "Passport Photo",
    desc: "Generate passport and visa photos",
    icon: "📸",
    category: CATEGORIES.image,
    seoTitle: "Passport Photo Free — Online Tool",
    seoDesc: "Free passport photo online tool. Generate passport and visa photos. Processed on our servers, no signup required.",
    seoKeywords: [
        "passport photo maker online free tool",
        "create passport photo online free tool",
        "free passport photo browser based tool",
        "online ID photo generator free tool",
        "passport photo size online free tool",
        "free online passport photo maker tool",
        "passport photo no signup free online",
        "create visa photo online free tool",
        "free browser based passport photo tool",
        "passport photo background remover online free"
      ],
    description: "Generate compliant passport and visa photos from a regular photo. Auto-detects face position, crops to correct dimensions, and adjusts background color to meet official requirements (white, light gray, or off-white). Supports US, UK, EU, China, and 50+ other country specifications.",
    howToUse: [
      { heading: "Upload a photo", text: "Use a frontal face photo with neutral expression and plain background." },
      { heading: "Select country specification", text: "Choose the country (US, UK, Schengen, China, etc.) to auto-apply correct dimensions and background." },
      { heading: "Adjust crop and background", text: "Fine-tune face position and background color if auto-detection needs correction." },
      { heading: "Generate and download", text: "Click Generate. Download the passport-compliant photo." },
    ],
    useCases: [
      { title: "Visa applications", text: "Generate visa-compliant photos for US, UK, Schengen, or other visa applications." },
      { title: "Passport renewal", text: "Create passport-compliant photos from home instead of going to a photo studio." },
      { title: "ID card photos", text: "Generate photos that meet national ID card specifications." },
    ],
    faq: [
      { q: "Is this accepted by official passport agencies?", a: "The tool follows official dimension and background specifications. However, some countries require photos to be taken by an approved studio. Always check the official requirements." },
      { q: "What are the common specifications?", a: "US passport: 2×2 inches (51×51 mm). Schengen visa: 35×45 mm. UK passport: 35×45 mm. China passport: 33×48 mm." },
      { q: "Can I fix background color?", a: "Yes. The tool can replace background with white, light gray, or off-white to meet official requirements." },
    
      { q: "You are asking for a passport photo — is it safe?", a: "It is handled the same way as any other upload: sent to our server to generate the ID photo, processed in memory, and not stored afterwards. No copy is retained after the response." },],
    relatedTools: ["image-crop", "image-resize", "image-color-adjust"],
  },

  "image-generate-memes": {
    title: "Meme Generator",
    desc: "Add top and bottom text to any image",
    icon: "😂",
    category: CATEGORIES.image,
    seoTitle: "Meme Generator Free — Online Tool",
    seoDesc: "Free meme generator online tool. Add top and bottom text to any image. Processed on our servers, no signup required.",
    seoKeywords: [
        "meme generator online free tool",
        "create meme online free tool",
        "free meme generator browser based",
        "online meme maker free tool",
        "custom meme creator online free tool",
        "free online meme generator tool",
        "meme generator no signup free online",
        "add text to image meme online free tool",
        "free browser based meme maker",
        "funny meme generator online free tool"
      ],
    description: "Create memes by adding customizable top and bottom text to any image. Choose from classic meme fonts (Impact, Arial), set text size, color, outline, and alignment. Also includes a library of popular meme templates. Download as PNG for social sharing.",
    howToUse: [
      { heading: "Upload an image or choose template", text: "Upload your own image or pick from popular meme templates (Distracted Boyfriend, Drake, etc.)." },
      { heading: "Add top and bottom text", text: "Type top text and bottom text. Adjust font size, color, and outline." },
      { heading: "Preview and download", text: "Preview the meme. Click Download to save as PNG." },
    ],
    useCases: [
      { title: "Social media marketing", text: "Create meme-style posts to increase engagement on Twitter, Instagram, LinkedIn." },
      { title: "Team communication", text: "Create lighthearted memes for team chats and internal newsletters." },
      { title: "Event promotion", text: "Create funny memes to promote events, product launches, or campaigns." },
    ],
    faq: [
      { q: "What font is used for memes?", a: "Impact (bold, white with black outline) is the classic meme font. This tool also supports Arial and Comic Sans." },
      { q: "Can I use this for commercial purposes?", a: "Using popular meme templates is generally fine for commercial use. However, ensure you have rights to the source image if you're not using the built-in templates." },
      { q: "Can I add more text boxes?", a: "Currently top + bottom only. Multi-text-box support is a planned feature." },
    
      { q: "Do you store the photos I turn into memes?", a: "No. The image is uploaded only because compositing runs on the server, and it is discarded as soon as the meme is returned." },],
    relatedTools: ["image-watermark", "image-border", "text-formatter"],
  },

  "image-beautify-screenshots": {
    title: "Beautify Screenshots",
    desc: "Add padding, shadow, and borders to screenshots",
    icon: "✨",
    category: CATEGORIES.image,
    seoTitle: "Beautify Screenshots Free — Online Tool",
    seoDesc: "Free beautify screenshots online tool. Add padding, shadow, and borders to screenshots. Processed on our servers, no signup required.",
    seoKeywords: [
        "screenshot beautifier online free tool",
        "beautify screenshot online free tool",
        "free screenshot beautifier browser based",
        "online screenshot enhancer free tool",
        "add shadow to screenshot online free tool",
        "free online screenshot beautifier tool",
        "screenshot beautifier no signup free online",
        "mockup screenshot online free tool",
        "free browser based screenshot enhancer",
        "device frame screenshot online free tool"
      ],
    description: "Transform raw screenshots into polished marketing assets. Add padding, rounded corners, drop shadow, browser window frame, and gradient background. Essential for product hunt launches, documentation, and sales decks. Make your app screenshots look professional with one click.",
    howToUse: [
      { heading: "Upload a screenshot", text: "Drag and drop a browser or app screenshot. PNG with transparency works best." },
      { heading: "Choose a style preset", text: "Select from: Browser Window, Phone Frame, Drop Shadow, Gradient Background, or Minimal." },
      { heading: "Customize", text: "Adjust padding, corner radius, shadow intensity, and background gradient." },
      { heading: "Apply and download", text: "Click Apply. Download as PNG with transparent background or solid background." },
    ],
    useCases: [
      { title: "Product Hunt launch", text: "Create beautiful screenshot assets for your Product Hunt launch gallery." },
      { title: "Documentation", text: " Beautify screenshots for user guides, tutorials, and API docs." },
      { title: "Sales decks", text: "Add polished screenshots to investor pitches and sales presentations." },
    ],
    faq: [
      { q: "What is the best output format?", a: "PNG with transparent background gives you the most flexibility for placing screenshots on different backgrounds in your designs." },
      { q: "Can I add a browser window frame?", a: "Yes. The Browser Window preset adds a macOS-style title bar (red/yellow/green dots) above your screenshot." },
      { q: "Is my screenshot data private?", a: "Images are processed server-side and deleted after processing. Not stored permanently." },
    ],
    relatedTools: ["image-border", "image-color-adjust", "svg-editor"],
  },

  "find-duplicates": {
    title: "Find Duplicates",
    desc: "Compare images and detect duplicates with perceptual hashing",
    icon: "🔍",
    category: CATEGORIES.image,
    seoTitle: "Find Duplicates Free — Online Tool",
    seoDesc: "Free find duplicates online tool. Compare images and detect duplicates with perceptual hashing. Processed on our servers, no signup required.",
    seoKeywords: [
        "find duplicate files online free tool",
        "duplicate file finder online free tool",
        "free duplicate finder browser based tool",
        "online duplicate photo finder free tool",
        "find duplicate images online free tool",
        "free online duplicate file detector tool",
        "duplicate finder no signup free online tool",
        "remove duplicate files online free tool",
        "free browser based duplicate detector",
        "find duplicate documents online free tool"
      ],
    description: "Detect duplicate or near-duplicate images using perceptual hashing (pHash). Finds images that are visually similar even if they have different file names, formats, or slight color/size variations. Essential for cleaning up photo libraries and removing redundant assets.",
    howToUse: [
      { heading: "Upload images to compare", text: "Drag and drop 2 or more images. Or upload an entire folder of images for batch comparison." },
      { heading: "Set similarity threshold", text: "Adjust the threshold (0-100%). Higher = only exact duplicates. Lower = includes visually similar images." },
      { heading: "Scan for duplicates", text: "Click Scan. The tool computes perceptual hashes and compares them." },
      { heading: "Review results", text: "Duplicate/near-duplicate pairs are displayed with similarity score. Choose which to delete." },
    ],
    useCases: [
      { title: "Photo library cleanup", text: "Find and remove duplicate photos from your collection (same photo saved multiple times, edited vs. original, etc.)." },
      { title: "Asset deduplication", text: "Clean up design asset folders by finding visually identical images with different names or formats." },
      { title: "Copyright enforcement", text: "Find unauthorized copies of your images that have been slightly modified (cropped, recompressed, color-adjusted)." },
    ],
    faq: [
      { q: "What is perceptual hashing?", a: "Unlike cryptographic hashing (MD5, SHA), perceptual hashing generates similar hashes for visually similar images. Two images that are 90% similar will have similar pHash values." },
      { q: "Can it detect cropped or resized duplicates?", a: "Yes. Perceptual hash is resilient to resizing and minor cropping. But heavily cropped images may not match." },
      { q: "What similarity threshold should I use?", a: "90%+ = near-exact duplicates. 70-90% = visually very similar (likely duplicates with minor edits). Below 70% = similar but possibly different images." },
    
      { q: "Do I have to upload my files to find duplicates?", a: "Yes — comparison runs server-side, so the files are uploaded. They are used for that request only and are not stored afterwards." },],
    relatedTools: ["image-info", "image-compress", "image-strip-metadata"],
  },

  // ==================== P0-6 File Toolbox (local, zero dependency) ====================
  "file-toolbox": {
    title: "File Toolbox",
    desc: "Inspect, ZIP, dedupe, batch rename, hex view and AES-encrypt files locally",
    icon: "🗃️",
    badge: "Studio",
    category: CATEGORIES.dev,
    seoTitle: "File Toolbox Free — ZIP, Duplicate Finder, Hex View & Encrypt Files",
    seoDesc: "Free local file toolbox: detect file types, create ZIP archives, find duplicates by SHA-256, batch rename, view hex and AES-256 encrypt. No upload.",
    seoKeywords: [
      "file type detector online free",
      "create zip file browser free",
      "open zip online no upload",
      "find duplicate files free online",
      "batch rename files online free",
      "hex viewer online free",
      "encrypt file with password online free",
      "aes 256 encrypt file browser",
    ],
    description: "A local file workbench in one page. Detect a file's real type from its magic bytes (even when the extension lies), pack files into a ZIP with native compression, browse and extract an existing ZIP, find byte-identical duplicates with SHA-256, generate a batch-rename plan, read raw hex, and encrypt or decrypt files with AES-256-GCM. Everything runs in your browser — no upload, no account.",
    howToUse: [
      { heading: "Add files", text: "Choose files or a whole folder, or drag them onto the page. Types are sniffed from magic bytes, not just the extension." },
      { heading: "Pick a tool", text: "Inspect shows real type and size. ZIP packs or opens archives. Duplicates hashes every file." },
      { heading: "Rename or inspect bytes", text: "Rename builds a preview with tokens like {name}-{n}. Hex view pages through the first megabyte." },
      { heading: "Encrypt if needed", text: "Set a password and encrypt a file into a .ctf container, or decrypt one back." },
    ],
    useCases: [
      { title: "Clean up a folder", text: "Find byte-identical duplicates and see how much space keeping one copy would reclaim." },
      { title: "Share a bundle", text: "Pack a set of files (or renamed copies) into a ZIP without uploading anything." },
      { title: "Protect a file", text: "Encrypt a sensitive document with a password before sending it through another channel." },
    ],
    faq: [
      { q: "Are my files uploaded?", a: "No. Reading, hashing, zipping, hex viewing and encryption all happen in your browser. There is no server for this tool." },
      { q: "Can it rename files in place?", a: "No — browsers are not allowed to rename files on disk. It generates renamed copies, which you can download individually or as a ZIP." },
      { q: "Does it open password-protected ZIPs?", a: "No. Encrypted ZIP entries are detected and labelled; ZIP password decryption is not supported. Use the Encrypt tab for AES-256-GCM instead." },
      { q: "What encryption is used?", a: "AES-256-GCM with a PBKDF2-SHA256 key (210,000 iterations) and a random salt and IV. The output is a .ctf file with no password recovery." },
      { q: "Is there a size limit?", a: "No server limit, but files are held in browser memory. Very large folders or multi-gigabyte files can hit memory limits, and ZIP64 is not supported (4 GB / 65535 entries)." },
    ],
    relatedTools: ["hash", "find-duplicates", "file-viewer", "image-strip-metadata"],
  },

  "file-viewer": {
    title: "File Viewer",
    desc: "Preview 135+ file formats — PDF, Word, Excel, CAD, 3D, images & more",
    icon: "👁️",
    category: CATEGORIES.dev,
    url: "https://viewer.craftisle.com",
    seoTitle: "Free Online File Viewer — Open PDF, Word, Excel, DWG, STL, 135+ Formats",
    seoDesc: "Open and preview 135+ file formats in your browser — PDF, DOCX, XLSX, PPTX, DWG, STL, EPUB, ZIP and more. No install, no upload, 100% private.",
    seoKeywords: [
        "file viewer online free tool",
        "view file online free tool",
        "free file viewer browser based tool",
        "online document viewer free tool",
        "preview file online free tool",
        "free online file previewer tool",
        "file viewer no signup free online tool",
        "open file online free tool",
        "free browser based file viewer tool",
        "view PDF image text online free tool"
      ],
    badge: "New",
    description: "<strong>Preview 135+ file formats directly in your browser</strong> — no software installation, no upload, 100% private.<br/><br/><strong>Documents:</strong> Open PDF, Word (DOC, DOCX), Excel (XLS, XLSX, CSV), PowerPoint (PPT, PPTX), TXT, RTF, and ODT files instantly.<br/><br/><strong>Design & Engineering:</strong> View CAD drawings (DWG, DXF, DWF), 3D models (STL, OBJ, GLTF, GLB, FBX, PLY), and blueprints without AutoCAD or Fusion 360.<br/><br/><strong>Images:</strong> Preview JPG, PNG, GIF, WEBP, BMP, TIFF, SVG, HEIC, RAW (CR2, NEF, ARW), PSD, and ICO files.<br/><br/><strong>Archives:</strong> Browse ZIP, RAR, 7Z, TAR, GZ archive contents without extracting.<br/><br/><strong>Code & Data:</strong> View source code (JS, TS, Python, Java, C++, Rust, Go, JSON, XML, YAML, HTML, CSS) and data files.<br/><br/><strong>Media & E-Books:</strong> Read EPUB e-books, play audio/video, preview fonts (TTF, OTF, WOFF).<br/><br/><strong>How it works:</strong> All processing happens locally in your browser. Files are never uploaded to any server. Your data stays on your device — perfect for confidential documents, proprietary CAD files, and sensitive data.",
    howToUse: [
      { heading: "Upload or drag & drop any file", text: "Drag a file onto the upload zone, or click to browse. Supports 135+ formats including PDF, DOCX, XLSX, DWG, STL, EPUB, ZIP, images, code files, and more." },
      { heading: "Instant local preview", text: "The file is processed entirely in your browser using local rendering. No upload, no server — just instant preview. Multi-page documents support page navigation." },
      { heading: "Explore and interact", text: "Zoom, pan, rotate (3D models), scroll, and navigate. CAD and 3D files support orbit controls. PDFs support page thumbnails and text search." },
      { heading: "Open another file", text: "Drop another file or click Browse. Each preview is independent. Compare different files by opening them side by side in multiple tabs." },
    ],
    useCases: [
      { title: "Open email attachments instantly", text: "Preview Word, Excel, PDF, and PowerPoint attachments from email without downloading or opening desktop apps. Works on any device including mobile." },
      { title: "View CAD drawings on the go", text: "Open DWG/DXF drawings from clients or colleagues directly in your browser. No AutoCAD license needed. Supports zoom, pan, and measure." },
      { title: "Preview 3D models anywhere", text: "View STL, OBJ, GLTF, FBX 3D models for 3D printing, game dev, or design review. Rotate, zoom, and inspect meshes without installing heavy 3D software." },
      { title: "Inspect archives without extracting", text: "Browse ZIP, RAR, and 7Z archive contents. Preview individual files inside archives — images, documents, and text files — without extracting." },
      { title: "Read EPUB and documents on mobile", text: "Open EPUB e-books, PDFs, and Office documents on your phone or tablet. No app installation needed — works in Safari and Chrome." },
      { title: "Quick code file viewer", text: "View source code files with syntax highlighting. Supports 20+ programming languages including JavaScript, Python, Java, C++, Rust, Go, and TypeScript." },
    ],
    faq: [
      { q: "Are my files uploaded to a server?", a: "No. All files are processed entirely in your browser using local Blob URLs and browser APIs. No data ever leaves your device. This makes it safe for confidential documents, proprietary designs, and sensitive data." },
      { q: "What is the maximum file size?", a: "50 MB per file. Larger files may cause performance issues due to browser memory limits. For files over 50 MB, consider using dedicated desktop software." },
      { q: "Can I open DWG files without AutoCAD?", a: "Yes. The viewer renders DWG and DXF files entirely in the browser. You get full zoom, pan, and layer control without installing AutoCAD, DraftSight, or any CAD software." },
      { q: "Does it support 3D model formats for 3D printing?", a: "Yes. STL, OBJ, GLTF/GLB, PLY, and FBX are all supported. You can rotate, zoom, inspect mesh topology, and verify models before sending them to a 3D printer." },
      { q: "Can I view HEIC photos from iPhone?", a: "Yes. The viewer supports HEIC/HEIF image format, so you can preview iPhone photos directly in the browser without converting to JPG first." },
      { q: "Does it work on mobile phones and tablets?", a: "Yes. The viewer is fully responsive and works on iOS Safari, Android Chrome, and iPad browsers. Touch gestures are supported for zoom and pan." },
      { q: "Can I edit PDFs or Word documents?", a: "No. This is a preview/viewer tool only. For PDF editing, check out our dedicated PDF tools. For Word editing, use Google Docs or Microsoft Office Online." },
      { q: "What archive formats are supported?", a: "ZIP, RAR, 7Z, TAR, GZ, and BZ2. You can browse the archive contents and preview individual files without extracting the entire archive." },
    ],
    relatedTools: ["pdf-tools", "markdown", "diff", "csv-json", "image-info", "svg-editor"],
  },

  "create-gif": {
    title: "Create GIF",
    desc: "Create animated GIFs from multiple image frames",
    icon: "🎞️",
    category: CATEGORIES.image,
    seoTitle: "Create GIF Free — Online Categories.Image Tool",
    seoDesc: "Free create gif online tool. Create animated GIFs from multiple image frames. Processed on our servers, no signup required.",
    seoKeywords: [
        "GIF creator online free tool",
        "create GIF online free tool",
        "free GIF maker browser based tool",
        "online animated GIF creator free tool",
        "make GIF from images online free tool",
        "free online GIF generator tool",
        "GIF creator no signup free online tool",
        "create animated GIF online free tool",
        "free browser based GIF maker tool",
        "GIF maker from video online free tool"
      ],
    description: "Create animated GIFs from multiple image frames. Upload sequential images (frame1.png, frame2.png, ...) or extract frames from a video. Set frame delay (speed), loop count (once or infinite), and optimize for file size. Essential for creating animated demos, loading spinners, and social media animations.",
    howToUse: [
      { heading: "Upload image frames", text: "Drag and drop multiple images in order (they will be animated sequentially)." },
      { heading: "Set animation parameters", text: "Set frame delay (ms per frame), loop count (1 = play once, 0 = loop infinitely)." },
      { heading: "Preview animation", text: "Preview the animated GIF. Adjust timing if needed." },
      { heading: "Generate and download", text: "Click Generate GIF. Download the result." },
    ],
    useCases: [
      { title: "Loading spinners", text: "Create animated loading indicators for websites and apps." },
      { title: "Product demos", text: "Create GIF animations showing how to use a feature in your app." },
      { title: "Social media animations", text: "Create short animated posts for Twitter, LinkedIn, or Slack." },
    ],
    faq: [
      { q: "What is the maximum GIF file size?", a: "Limited by browser memory. For GIFs over ~10 MB, consider using MP4 or WebM (video) instead — they have much better compression for animations." },
      { q: "Can I edit an existing GIF?", a: "Upload the GIF frames (you'll need to extract frames first using another tool). This tool creates GIFs from images; it doesn't edit existing GIFs." },
      { q: "Why is my GIF file so large?", a: "GIF uses lossless compression and is limited to 256 colors per frame. For smaller files, use video format (MP4) or convert to WebP animated image." },
    
      { q: "Are the frames I upload kept on your server?", a: "No. The frames are needed server-side to encode the GIF, and they are discarded once the animation is returned." },],
    relatedTools: ["image-to-pixel", "image-convert", "image-compress"],
  },

  // ==================== Handwriting Animation ====================
  "handwriting-animation": {
    title: "Handwriting Animation Generator",
    desc: "Convert text into beautiful handwriting animations, free online tool",
    icon: "✍️",
    badge: "New",
    category: CATEGORIES.generator,
    stars: 5,
    seoTitle: "Handwriting Animation Generator — Free Online",
    seoDesc: "Free handwriting animation generator. Turn any text into handwriting animations with 8 fonts, custom speed, loop mode and SVG export. No signup.",
    seoKeywords: [
      // Core
      "handwriting animation generator free",
      "create handwriting animation online free",
      "handwriting animation maker online",
      "free online handwriting animation tool",
      "handwriting effect online free",
      "animated text generator free online",
      "SVG handwriting animation online",
      "browser based handwriting animation maker",
      // Use cases
      "handwriting animation for Instagram free",
      "handwriting animation for TikTok free",
      "create handwriting video online free",
      "handwriting animation for YouTube Shorts",
      "personalized greeting card animation free",
      "handwriting effect for social media free",
      "animated text for video intros free",
      "calligraphy animation generator online",
      "stroke order animation free online",
      // Long-tail
      "convert text to handwriting animation free",
      "free handwriting animation no signup no watermark",
      "handwriting animation with stroke order free",
      "create animated handwriting video online",
      "free online tool to animate handwriting",
      "handwriting animation export SVG free",
      "8 handwriting fonts animation free online",
      "custom speed handwriting animation free",
      "loop handwriting animation online free",
      "handwriting animation for education free",
      "language learning handwriting animation free",
      "CJK character handwriting animation free",
      "Chinese Japanese Korean handwriting animation",
      "free handwriting animation tool no registration",
      "best free handwriting animation generator online",
      "handwriting animation maker browser based free",
      "animate text like handwriting online free",
      "free tool to create handwriting animation video",
      "how to make hand drawn animation",
      "hand drawn animation software",
      "hand drawn digital animation",
      "hand drawn animation online free",
      "make text look hand drawn online",
      "writing animation generator",
      "writing animation",
      "handwritten animation",
    ],
    description:
      "<strong>Convert any text into beautiful handwriting animations</strong> — completely free, no sign-up required.<br/><br/>" +
      "<strong>8 built-in fonts:</strong> Caveat, Italianno, Tangerine, Parisienne, Suez One, Klee One, Amiri, Tilana — each with authentic stroke order animation.<br/><br/>" +
      "<strong>Custom speed:</strong> Choose slow, normal, or fast animation speed. Loop mode plays continuously; single-play mode runs once.<br/><br/>" +
      "<strong>100% browser-based:</strong> All rendering happens locally in your browser. No data is uploaded to any server. Your text stays private.",
    howToUse: [
      { heading: "Enter your text", text: "Type or paste any text into the text area. Supports all languages and Unicode characters." },
      { heading: "Choose a font", text: "Select from 8 beautiful handwriting fonts. Each font animates with authentic stroke order." },
      { heading: "Adjust settings", text: "Set animation speed (slow/normal/fast), font size, and loop mode. Click Replay to preview." },
      { heading: "Export (optional)", text: "Use your browser's screen recorder (Cmd+Shift+5 on Mac) to capture the animation as a video." },
    ],
    useCases: [
      { title: "Social media content", text: "Create handwriting animation videos for Instagram, TikTok, Twitter, and YouTube Shorts. Export as GIF or screen-record as MP4." },
      { title: "Educational videos", text: "Show proper stroke order for calligraphy or language learning content. Supports CJK characters with correct stroke order." },
      { title: "Personalized greetings", text: "Generate handwriting animations for birthday/holiday cards and send as video messages. Add names, dates, and personal notes." },
      { title: "Product demos", text: "Add a human touch to product videos with handwritten annotation animations. Great for app demos and tutorials." },
      { title: "Wedding invitations", text: "Create elegant handwriting animation videos for wedding invitations, save-the-date announcements, and thank you cards." },
      { title: "Business presentations", text: "Add handwritten emphasis to slides and pitch decks. The human touch makes data and ideas more relatable." },
      { title: "Language learning", text: "Show proper stroke order for Chinese, Japanese, and Korean characters. Essential for calligraphy and handwriting practice videos." },
    ],
    faq: [
      { q: "Is this tool really free?", a: "Yes. 100% free, no sign-up required, no usage limits, no watermark. All processing happens in your browser." },
      { q: "Can I download the animation as a video?", a: "Yes. Leave the export format on WebM and click Export — the animation is recorded straight from the canvas with the MediaRecorder API and downloaded as a .webm video file. (If you would rather have a GIF, switch the format selector to GIF before exporting.)" },
      { q: "Can I export as GIF?", a: "Yes! Click the GIF Export button to render the animation as a downloadable GIF file. Supports custom frame rate and loop settings." },
      { q: "Does it support Chinese, Japanese or Korean characters?", a: "Partly. Klee One animates Japanese kana plus first- and second-grade kanji. There is currently no Chinese or Korean font in the bundle, so Chinese and Korean text will not animate — the tool is honest about this rather than producing broken strokes." },
      { q: "Can I use my own font?", a: "Not yet — the tool ships with 8 built-in fonts: Caveat, Italianno, Tangerine, Parisienne, Suez One, Klee One, Amiri and Tillana. Each one carries its own stroke data, which is what makes the drawing animation possible." },
      { q: "Is my text sent to a server?", a: "No. All rendering is done 100% in your browser using Canvas API. Your text never leaves your device." },
      { q: "What languages are supported?", a: "Whatever the bundled fonts cover: Latin (all eight), Arabic (Amiri), Hebrew (Suez One), Devanagari (Tillana), and Japanese kana plus first- and second-grade kanji (Klee One). Stroke-by-stroke animation needs per-font stroke data, so a script must have a matching font — Unicode coverage on its own is not enough." },
      { q: "Can I adjust the animation speed?", a: "Yes. Choose from Slow, Normal, or Fast animation speed. You can also enable Loop mode for continuous playback." },
      { q: "Is this the same as animated writing or animated cursive writing?", a: "Yes — handwriting animation, animated writing and animated cursive writing all describe the same effect: text that draws itself stroke by stroke as if written by hand. Type any text, then pick a cursive font (Caveat, Italianno, Tangerine or Parisienne) for the flowing handwritten look most people mean by animated cursive writing." },
      // 🔴 对应 GSC 实测变体词族（约 30 曝光，全部 P56-72）：animated handwriting text
      // generator 7@P71.6、writing animation generator 8@P72、handwriting text animation
      // 4@P58、hand writing animation 4@P56、animated handwriting generator 4@P61、
      // animated handwriting 4@P57、hand written animation 4@P64、handwritten animation 1@P12。
      // 与上一条 FAQ 同构：同一效果的不同问法，无新技术声明。
      { q: "Is this the same as an animated handwriting text generator or handwriting text animation?", a: "Yes — animated handwriting, handwriting text animation and animated handwriting text generator all describe the same effect: your text draws itself stroke by stroke, as if a hand were writing it. Type your phrase, pick one of the 8 handwriting fonts, and the animation renders in this tab — no upload, no signup, no watermark." },
      { q: "Can I make a hand drawn animation with this, and is there hand drawn animation software?", a: "Yes — this is hand drawn animation software in the browser. Type a phrase, choose one of the 8 fonts, and it is drawn stroke by stroke on a canvas, exactly as if a hand were writing it. What distinguishes it from hand drawn digital animation packages that install on your machine is where the work happens: the drawing, the stroke data and the video export all run in this tab, so there is no install, no project file, no render queue and no export wait. Hand drawn animation used to mean After Effects or a drawing tablet; for text-based hand drawn animation this page does the same result in about ten seconds." },
      // 🔴 对应 GSC 未捕获近义变体：writing animation generator 8@P72、hand written animation
      // 4@P64、handwritten animation 1@P12。与 FAQ #9(animated writing/cursive writing)、#10
      // (animated handwriting text generator) 同构——同一效果的不同问法，无新技术声明。零编造。
      { q: "Is this a writing animation generator or a hand written animation maker?", a: "Yes — a writing animation generator, writing animation and handwriting animation all describe the same effect: your text draws itself stroke by stroke, as if a hand were writing it. Type your phrase, pick one of the 8 handwriting fonts (Caveat, Italianno, Tangerine, Parisienne, Suez One, Klee One, Amiri or Tillana), and it animates in this tab. Some search for 'hand written animation' or 'handwritten animation maker' — the result is identical, and it needs no upload, no signup and no watermark." },
    ],
    relatedTools: ["create-gif", "image-to-pixel", "markdown", "handwriting-worksheet"],
  },

  "handwriting-worksheet": {
    title: "Handwriting Practice Sheets",
    desc: "Generate printable handwriting practice and tracing worksheets",
    icon: "📝",
    badge: "New",
    category: CATEGORIES.generator,
    stars: 5,
    seoTitle: "Handwriting Practice Sheets — Free Printable Letter Tracing Worksheets",
    seoDesc: "Free handwriting practice sheets and letter tracing worksheets. Make printable A4 pages for a-z, A-Z, numbers or your own words. Browser only, no signup.",
    seoKeywords: [
      "letter b handwriting practice",
      "letter c handwriting practice",
      "letter f handwriting practice",
      "letter handwriting practice",
      "handwriting practice sheets",
      "handwriting practice sheets pdf",
      "make handwriting practice sheet",
      "first grade handwriting practice",
      "letter tracing pages",
      "handwriting worksheets for kids",
      "printable handwriting worksheets",
      "letter tracing worksheets pdf",
      "free handwriting practice sheets",
      "handwriting practice sheet generator",
      "blank handwriting practice paper",
      "cursive handwriting practice sheets",
      "handwriting tracing generator",
      "make my own handwriting practice sheet",
      "letter recognition practice sheets",
      "handwriting practice templates free",
    ],
    description:
      "<strong>Build a printable handwriting practice sheet in about ten seconds.</strong> Pick a letter set (a–z, A–Z, paired Aa–Zz, 0–9, or letters plus numbers), choose how many times each letter repeats across the row, and the page is laid out for you — one row per letter, fading from a solid model letter on the left to a nearly blank cell on the right, with baseline and midline guides so a child knows where the letter sits.<br/><br/>You can also paste your own words or lines of text, which is the format teachers and parents actually ask for: <em>letter handwriting practice</em> for single letters, sight-word lists, and name-writing drills. Everything is drawn on a canvas inside your browser, then exported as a PNG or sent to the printer as an A4 PDF. No upload, no account, no watermark.",
    howToUse: [
      { heading: "Choose what to practise", text: "Letters for tracing drills (a–z, A–Z, Aa pairs, numbers, or a mixed set). Switch to Words or Custom text to paste your own sight words, name spellings or full lines." },
      { heading: "Pick a practice style", text: "Trace prints a grey model letter that fades across the row. Outline prints a hollow letter for older children. Solid prints clean black letters to copy by eye." },
      { heading: "Tune the layout", text: "Set how many repetitions fit per row, the letter size, and how many extra blank rows to add for free writing. Baseline and midline guides can be switched off." },
      { heading: "Export or print", text: "Download the page as a PNG, or use Print / Save as PDF to get an A4 page through your own printer dialog." },
    ],
    useCases: [
      { title: "Early letter recognition", text: "One row per letter for a–z or A–Z, with the model letter fading so the child copies it progressively rather than tracing the same outline twenty times." },
      { title: "Sight-word practice", text: "Paste the word list you are working through and get one row per word. Add blank rows at the bottom for the child to write the words again unaided." },
      { title: "Name writing", text: "Generate practice rows for a specific name so a child can master the capital letter and the letter spacing before signing anything." },
      { title: "Number formation", text: "The 0–9 and letters-plus-numbers sets cover the numeric column of most kindergarten handwriting standards alongside the letters." },
      { title: "Homeschool and tutoring printables", text: "Generate a fresh page whenever the previous one is full instead of reprinting the same worksheet, and vary letter size as the learner progresses." },
    ],
    faq: [
      { q: "Is this really free, and do I need an account?", a: "Yes — free with no account, no signup, no usage limit and no watermark. The worksheet is drawn on a canvas in your browser tab; there is no server that could store anything, because there is nothing sent to one." },
      { q: "How do I get a handwriting practice sheet as a PDF?", a: "Click Print / Save as PDF. The page is handed to your browser's print dialog already sized for A4 — choose \"Save as PDF\" as the destination and set margins to none. Using the browser's own print pipeline is why the output is a clean vector-ish page rather than a screenshot." },
      { q: "What is the difference between trace and outline styles?", a: "Trace prints a solid grey model letter that fades lighter with each repetition, so early writers have something solid to follow and the last cell is nearly empty. Outline prints a hollow letter with only the contour drawn, which suits children who already know where the letter sits but need the shape reminder. Solid prints clean black letters to copy from by eye." },
      { q: "What are the baseline and midline guides for?", a: "The baseline is the line the letter sits on; the midline marks the top of the lowercase x-height. Together they tell a learner where to start and how tall the letter should be — the single most common handwriting error is a letter of the wrong height, and those two lines are what fix it. Turn them off once the child is consistent." },
      { q: "Can I practise letters other than the English alphabet?", a: "This generator covers Latin a–z, A–Z and 0–9, which is what the tracing model fonts cover. For other scripts use Custom text and paste your own lines — the page layout, guides and repetition gradient still work, though the model letters will render in your browser's default cursive font rather than a hand-drawn style." },
      { q: "Will my text be uploaded anywhere?", a: "No. All layout is drawn on an HTML canvas in this tab. There is no upload endpoint, so anything you paste — a child's name, a reading list, private notes — stays on your device." },
    ],
    relatedTools: ["handwriting-animation", "create-gif", "markdown"],
  },

  "typing-test": {
    title: "Typing Speed Test",
    desc: "Measure WPM and accuracy with timed typing tests",
    icon: "⌨️",
    badge: "New",
    category: CATEGORIES.utility,
    stars: 5,
    seoTitle: "Typing Speed Test — Free Online WPM Test, 15s to 5min",
    seoDesc: "Free typing speed test in your browser. Measure WPM, CPM and accuracy over 15, 30, 60, 120 or 300 seconds. English and Chinese. No signup, no download.",
    seoKeywords: [
      "typing test",
      "typing test online",
      "typing test speed",
      "typing test online free",
      "typing test online 60 seconds",
      "typing test online 5 minutes",
      "typing test online 15 minutes",
      "typing test wpm",
      "typing test practice",
      "typing test in english online",
      "typing test free practice",
      "typing speed test tool",
      "wpm test online free",
      "typing test 30 seconds",
      "typing test 15 seconds",
      "typing test paragraph",
      "typing test accuracy",
      "free typing test no signup",
      "typing test chinese",
      "typing test japanese",
    ],
    description:
      "<strong>Measure your typing speed and accuracy in one pass.</strong> Pick a length — 15 seconds for a quick check, 60 seconds for a stable reading, up to 5 minutes for a number that does not swing — type the passage, and you get WPM, CPM, accuracy and the per-character breakdown showing exactly where you slipped.<br/><br/>Characters light up green when correct and red when wrong, so you can see whether a low score came from slow fingers or careless ones. Those need different fixes: speed responds to technique, accuracy responds to slowing down. English and Chinese passages are both included, and the timer counts the same way in each. Everything runs in this tab — no account, no download, and nothing is uploaded.",
    howToUse: [
      { heading: "Choose a length", text: "15 seconds for a quick check, 30 or 60 for a reliable number, 2 or 5 minutes for a benchmark you can compare against later." },
      { heading: "Pick your language", text: "English or Chinese. The passage changes with it, and the timer behaves identically." },
      { heading: "Type the passage", text: "Press Start and type from the beginning. The timer starts on your first keystroke, not before, so no time is lost to reading the passage first." },
      { heading: "Read the result", text: "WPM, CPM, accuracy, and a colour-coded view of every character you got right or wrong. Copy the summary if you want to keep it." },
    ],
    useCases: [
      { title: "Baseline before training", text: "Run it once, note the number, then run it again after a week of deliberate practice. A single test proves nothing; the gap between two does." },
      { title: "Hiring and screening", text: "For roles where typing speed matters — data entry, transcription, support — run candidates on the same 60-second passage and compare." },
      { title: "Diagnosing accuracy problems", text: "A high WPM with low accuracy means you are typing faster than you are reading, which is a reading-speed problem disguised as a typing problem." },
      { title: "Rebuilding muscle memory", text: "After a long stretch away from the keyboard, a 60-second test shows how much has faded and gives you something concrete to practise against." },
      { title: "Checking keyboard feel", text: "The same passage on two keyboards often produces different accuracy numbers. That difference is hardware, not ability." },
    ],
    faq: [
      { q: "Is this typing test free, and do I need to download anything?", a: "Free, with no account and no download. It runs entirely in this browser tab — there is nothing to install and nothing to sign up for. If you have seen sites offering a downloadable typing test app, that is a different product: this one works the moment the page loads." },
      { q: "How is WPM calculated?", a: "Five characters count as one word, which is the convention every typing test shares, so results are comparable across sites. A 40 WPM result means roughly 200 characters a minute. CPM is the raw character count and runs about five times higher." },
      { q: "What is a good typing speed?", a: "Around 40 WPM is a common office baseline; 60–80 is fast for sustained typing; above 100 is genuinely quick. Accuracy matters more than the headline number — 70 WPM at 99% accuracy produces more usable work than 90 WPM at 85% because you are not stopping to fix things." },
      { q: "Does the timer start when I press Start or when I begin typing?", a: "On your first keystroke. Pressing Start gives you time to read the passage without being charged for it, which is the only fair way to run it." },
      { q: "Can I practise with my own text?", a: "Not in this version — the passage is drawn from a built-in set so everyone tests on the same words and results stay comparable. Custom text is on the list, but a standard passage is what makes the number meaningful against other people's." },
      { q: "Is my typing recorded or uploaded anywhere?", a: "No. The timer, the comparison and the statistics all run in this tab. Nothing is transmitted and nothing is saved — close the page and the result is gone, which is what you want from something that reads your keystrokes." },
    ],
    relatedTools: ["counter", "create-gif", "markdown"],
  },

  "signature-maker": {
    title: "Signature Maker",
    desc: "Draw or generate a handwritten signature, export as PNG",
    icon: "✒️",
    badge: "New",
    category: CATEGORIES.utility,
    stars: 5,
    seoTitle: "Signature Maker — Free Online Handwritten Signature Generator",
    seoDesc: "Free signature maker in your browser. Draw or generate a handwritten signature, export transparent PNG for Word and email. No signup, no upload.",
    seoKeywords: [
      "signature maker",
      "signature maker free",
      "signature maker online",
      "signature maker online free",
      "signature maker for email",
      "signature maker copy and paste",
      "signature maker cursive",
      "signature maker png",
      "signature maker for names",
      "signature maker free no sign up",
      "digital signature maker online free",
      "name signature maker tool",
      "make signature online tool",
      "signature maker free cursive",
      "signature creator online tool",
      "professional signature maker free online",
      "free custom signature maker",
      "signature maker free png transparent",
    ],
    description:
      "<strong>Draw your signature, or type a name and let the page render it.</strong> The canvas accepts a mouse, a finger on a touchscreen or a stylus; the generated version gives each letter a slight offset and tilt so it reads as handwriting rather than typed text, and then you can trace over it to make it genuinely yours.<br/><br/>Export as a transparent PNG for Word documents, a 3× PNG for print, a JPG on white for anywhere transparency is a problem, or copy straight to the clipboard and paste into an email. Nothing is uploaded — the signature is drawn on a local canvas and never leaves the page. That matters more than it sounds: a signature is a legal mark of identity, and this one never travels anywhere.",
    howToUse: [
      { heading: "Draw it", text: "Sign on the canvas with a mouse, finger or stylus. Pick the ink colour and stroke width first — thin strokes disappear when the image is scaled down." },
      { heading: "Or generate from a name", text: "Type a name and press Generate. Each letter gets a small random offset and tilt so the output looks handwritten. Trace over the result to correct it." },
      { heading: "Set the background", text: "Transparent for PNG, Word and email; switch it off for a white background. Check the preview before exporting — a transparent signature on a dark email theme can become invisible." },
      { heading: "Export", text: "Transparent PNG, 3× PNG for print and Word, 2× JPG with a white background, or Copy to clipboard to paste straight into an email." },
    ],
    useCases: [
      { title: "Email signature", text: "Copy to clipboard and paste into your mail client. A PNG keeps the handwriting look without any font dependency on the recipient's machine." },
      { title: "Word and PDF documents", text: "Use the 3× PNG. It stays sharp when Word scales it to the text size, and Word preserves the transparency so the signature sits on the page cleanly." },
      { title: "Contracts and forms", text: "Sign offline in the browser, export, then attach. The file never touched a server, so there is no third party holding a copy of your signature." },
      { title: "Rebuilding an old signature", text: "If you have lost the shape of your own signature, generate a few versions, print them, and sign the copy you recognise as most like yours." },
      { title: "Brand marks and logos", text: "The handwriting styles and colour controls work for a wordmark as well as a name — useful when a business identity needs a signature-like element." },
    ],
    faq: [
      { q: "Is this signature maker free, with no sign up?", a: "Yes — free, no account, no signup, no usage limit and no watermark. It is a canvas drawing surface, so there is nothing to log into and nothing to pay for." },
      { q: "Can I copy my signature and paste it into an email?", a: "Yes. Copy to clipboard puts the image on your system clipboard, and you paste it straight into the email body. Most current browsers support this; if yours blocks it, the PNG download does the same job." },
      { q: "Will my signature be uploaded or stored anywhere?", a: "No. Drawing happens on an HTML canvas in this browser tab via pointer events — there is no network request at any point, and no history is kept. Close the tab and the signature is gone. For a legal mark of identity, that is the behaviour you want." },
      { q: "Why do you not offer AI signature generation or photo-to-signature conversion?", a: "Both require sending your data to someone else's server — a name or a photographed signature, uploaded and processed elsewhere. That is a poor trade for something this simple, so the generated version uses local font rendering with per-letter jitter instead. It needs no network and no upload." },
      { q: "Which export should I use for a Word document?", a: "The 3× PNG. Word scales images to fit the text line, so a low-resolution signature goes soft; the 3× version has enough pixels to stay sharp. Keep transparency on so it does not get a white box around it." },
      { q: "Why does my copied signature look small or transparent on a dark background?", a: "A transparent PNG has no background of its own, so it takes whatever colour is behind it — which is fine on white and invisible on a dark mail theme. Export the JPG version instead: it has a baked-in white background that reads correctly everywhere." },
    ],
    relatedTools: ["image-convert", "image-resize", "handwriting-animation"],
  },

  "css-minifier": {
    title: "CSS Minifier",
    desc: "Minify CSS in your browser — strip comments and whitespace",
    icon: "🎨",
    category: CATEGORIES.dev,
    stars: 5,
    seoTitle: "CSS Minifier — Minify CSS Online Free, No Upload",
    seoDesc: "Free CSS minifier that runs in your browser. Strip comments and whitespace safely — string literals and url() are protected. No upload, no signup.",
    seoKeywords: [
      "css minifier",
      "minify css online",
      "css minifier online free",
      "minify css",
      "css compressor",
      "compress css online",
      "minify css tool",
      "css optimizer online",
      "minify css without losing quality",
      "how to minify css",
      "what is minify css",
      "css minifier online",
      "minify css file",
      "reduce css file size",
    ],
    description:
      "<strong>Strip the bytes that carry no meaning, and nothing else.</strong> A minifier should not change what your stylesheet does — this one removes comments, collapses whitespace, tightens the spaces around <code>{ } : ;</code> and drops the final semicolon, then stops. It does not rename classes, reorder rules or merge selectors, because those change meaning in ways that are hard to debug later.<br/><br/>The interesting part is what it refuses to touch. String literals like <code>content: \"a  b\"</code> keep their internal spaces, unquoted <code>url()</code> arguments are left intact, and <code>/*! … */</code> licence headers survive even with comment stripping on — that is what the bang is for. Runs entirely in this tab, which matters when your stylesheet contains internal class names or tokens you would rather not hand to a third party.",
    howToUse: [
      { heading: "Paste the CSS", text: "Drop in a stylesheet or a single rule. The size counters below the input update as you type." },
      { heading: "Choose what to strip", text: "Comments, whitespace, structural spaces and the trailing semicolon are each toggleable, so you can see the effect of each one rather than trusting a black box." },
      { heading: "Minify and inspect", text: "The output shows the byte count before and after with the percentage saved. If a toggle made things worse, turn it off and re-run." },
      { heading: "Copy or download", text: "Copy the result directly, or clear both boxes and start again. Nothing is uploaded." },
    ],
    useCases: [
      { title: "Shrinking a production stylesheet", text: "Comments and indentation often account for a third of a stylesheet's size. Stripping them is free bytes with zero risk to behaviour." },
      { title: "Email HTML", text: "Most mail clients strip <code>&lt;style&gt;</code> tags entirely and some block external stylesheets, so inlining is often required — and minified CSS keeps the message under size limits." },
      { title: "Auditing before a build step", text: "If a bundler already minifies, running this first shows how much of the size reduction is coming from formatting alone versus from the build tool." },
      { title: "Finding dead whitespace in a generated file", text: "Files produced by a generator often carry formatting nobody chose. This makes the redundancy visible without committing to a change." },
      { title: "Preparing a snippet for a forum or email", text: "Pasting a 400-line stylesheet into a forum post wastes the reader's bandwidth. Minified, the same rules are a fraction of the size." },
    ],
    faq: [
      { q: "Is this CSS minifier free and does it upload my code?", a: "Free, no account, no upload. Everything runs in this browser tab — no request leaves the page. That is worth having when the stylesheet is an internal design system with class names you would rather keep inside." },
      { q: "Will minifying CSS break my stylesheet?", a: "Not with this tool, because it only removes what carries no meaning. String literals, unquoted url() arguments and /*! licence comments are protected before any whitespace is touched. It does not rename identifiers or reorder rules, so the cascade is unchanged." },
      { q: "Why are some comments kept even with strip comments on?", a: "Comments starting with /*! are licence and copyright notices by convention — a minifier that removes them can put you in breach of the licence they mark. They are always kept. Ordinary /* */ comments are removed." },
      { q: "How much does minification actually save?", a: "On a hand-written stylesheet with consistent indentation and commented sections, 20–40% is typical. On a file that is already minified, almost nothing — the counters above the output will tell you which case you are in before you bother." },
      { q: "Does it merge duplicate selectors or shorten colours?", a: "No. Both are real size wins, and both change the source in ways that make future edits harder and can interact badly with source maps. This tool deliberately stays out of that business." },
    ],
    relatedTools: ["html-visual-editor", "json-minify", "markdown", "px-rem-em-converter"],
  },

  "meta-tags-generator": {
    title: "Meta Tags Generator",
    desc: "Generate SEO, Open Graph and Twitter meta tags",
    icon: "🏷️",
    category: CATEGORIES.dev,
    stars: 5,
    seoTitle: "Meta Tags Generator — Free Open Graph & SEO Tag Generator",
    seoDesc: "Free meta tags generator. Build SEO, Open Graph, Twitter card and canonical tags with live length checks. Runs in your browser, no upload, no signup.",
    seoKeywords: [
      "meta tags generator",
      "open graph meta tags generator",
      "meta content tag generator",
      "meta tags font generator",
      "og meta tags generator",
      "seo meta tags generator",
      "twitter card generator",
      "generate meta tags online",
      "meta tag creator",
      "open graph generator",
      "how to add meta tags",
      "canonical tag generator",
    ],
    description:
      "<strong>Fill in the fields, get the tags, paste them into your <code>&lt;head&gt;</code>.</strong> It covers the four families that actually exist: the plain SEO tags (<code>title</code>, <code>description</code>, robots), the canonical link that tells search engines which of several identical URLs to index, Open Graph for how the page looks when shared on Facebook, Slack or LinkedIn, and Twitter cards for the X preview.<br/><br/>The character counters turn the two rules people most often get wrong into something visible: search results truncate a title past about 60 characters and a description past about 160, so you can see the truncation before Google does it for you. Attribute values are escaped, so a quote in your title cannot break out of the attribute. Everything runs in this tab — no font service is pinged and nothing is sent anywhere.",
    howToUse: [
      { heading: "Enter the title and description", text: "The counters turn amber past 60 and 160 characters — the points at which search results start cutting text off." },
      { heading: "Add the URL and share image", text: "The canonical link and the share previews need them. Use an absolute URL; a relative path will not resolve when the tag is shared." },
      { heading: "Pick what to include", text: "Toggle canonical, Open Graph, Twitter cards and robots independently. Omit robots while staging if you want the page kept out of the index." },
      { heading: "Copy into your head", text: "One Copy button takes the whole block. Paste it inside <head> and remove any duplicate tags already there — two descriptions means the engine picks one and you do not control which." },
    ],
    useCases: [
      { title: "A new page or landing page", text: "Start from the generated block instead of remembering which dozen tags a modern page is expected to carry." },
      { title: "Fixing a share preview that renders blank", text: "Most blank previews are a missing og:image or a relative image path. This generator makes both visible." },
      { title: "Resolving duplicate-URL confusion", text: "The same content served at two URLs splits signals. A canonical link states which one is authoritative." },
      { title: "Keeping a staging site out of the index", text: "Switch the robots tag to noindex while the page is in progress, then remove it at launch." },
      { title: "Auditing an existing head", text: "Fill in what the page should say, compare the output with what is actually there, and the difference is the bug list." },
    ],
    faq: [
      { q: "What meta tags actually matter for SEO?", a: "Two: the title and the meta description. They decide how the page appears in results. Canonical matters for duplicate URLs. Open Graph and Twitter cards affect link previews, not ranking. The keywords tag is included for completeness but Google has ignored it since 2009 — it will not help you rank." },
      { q: "How long should the title and description be?", a: "Aim for 50–60 characters on the title and 150–160 on the description. Search results truncate past those points, and the counters above the fields turn amber when you cross them. Write the important words first — anything cut off is at the end." },
      { q: "Do I still need the keywords tag?", a: "Not for Google, which stopped using it in 2009. It is still emitted because some internal search tools and other engines read it. If your site has an actual keyword strategy, the real work is putting those words in the body copy — Google ignores the meta tag and reads the page." },
      { q: "Is my content uploaded anywhere?", a: "No. The page is a form and a string builder running in your browser. It deliberately does not ping a font service to check whether your chosen font exists — that would send data out for no benefit, so verify your fonts yourself." },
      { q: "What is a canonical tag and when do I need one?", a: "It declares which URL is the real one when the same content is reachable at several. Without it, search engines may split ranking signal across the duplicates, or index the version you did not want. It matters for tracking parameters, http/https variants, and pages reachable with and without a trailing slash." },
      { q: "Why did my link preview show no image?", a: "Almost always og:image. It must be an absolute URL to a real image, at least 200×200 pixels for small cards or 1200×630 for a large one. A relative path or a path behind a hotlink block both fail silently, and this generator will happily emit a tag that points at a file that does not exist." },
    ],
    relatedTools: ["html-visual-editor", "css-minifier", "markdown", "json-ld-generator"],
  },

  // ==================== HTML Visual Editor ====================
  "html-visual-editor": {
    description: "Upload an .html file or paste HTML code, then edit it by clicking elements in a live preview instead of reading markup. Once loaded, you select an element in the preview and change its text and styling, then export the cleaned-up HTML. The page is parsed and rendered locally in your browser — no file is uploaded to a server.",
    title: "HTML Visual Editor",
    desc: "Upload or paste HTML, then edit visually with live preview. 100% browser-based, no upload.",
    icon: "🖊️",
    category: CATEGORIES.dev,
    seoTitle: "HTML Visual Editor Free — Online Tool",
    seoDesc: "Free HTML visual editor online. Upload or paste HTML code, edit visually with live preview. 100% browser-based, no signup required.",
    seoKeywords: [
    "HTML visual editor free online",
    "visual HTML editor online free",
    "edit HTML visually online free",
    "free HTML editor online no signup",
    "what you see is what you get HTML editor",
    "HTML visual editor no upload free",
    "free online HTML visual editor",
    "browser based HTML editor free",
    "visual web page editor online",
    "free HTML design editor online",
    "online visual HTML editor free"
  ],
    howToUse: [
      { heading: "Upload or paste HTML", text: "Click Upload to load an HTML file from your device, or paste HTML code directly into the editor." },
      { heading: "Edit visually", text: "Click any element in the preview to select it. Use the floating toolbar to edit text, change styles, and adjust attributes." },
      { heading: "Live preview", text: "All changes are reflected instantly in the live preview panel. No refresh needed." },
      { heading: "Export", text: "Click Export to download the edited HTML file. The output is clean, editor-free HTML ready for use." },
    ],
    useCases: [
      { title: "Quick HTML prototyping", text: "Design and tweak HTML snippets visually without writing code by hand." },
      { title: "Email template editing", text: "Load an HTML email template, tweak copy and styles, and export the result." },
      { title: "Landing page tweaks", text: "Make quick visual changes to a static HTML landing page without a full IDE." },
      { title: "Learning HTML/CSS", text: "See how changes in attributes and styles affect the rendered result in real time." },
    ],
    faq: [
      { q: "Is this tool really free?", a: "Yes. 100% free, no sign-up required, no usage limits. All processing happens in your browser." },
      { q: "Does it support CSS and JavaScript?", a: "Yes. The editor preserves all original CSS and JS in the HTML. Inline style editing is supported; external resources load normally." },
      { q: "Is my HTML uploaded to a server?", a: "No. All HTML is processed 100% locally using the browser FileReader API. Your code never leaves your device." },
      { q: "Can I edit complex frameworks like React or Vue HTML output?", a: "The editor works on final rendered HTML. It can edit the static output, but not the source components." },
      { q: "What file size is supported?", a: "Files up to 10MB are supported. Larger files may slow down the browser." },
    ],
    relatedTools: ["regex-vis", "handwriting-animation", "markdown"],
    stars: 4,
  },

  // ==================== Time Tools ====================
  "unix-to-date": {
    title: "Unix Timestamp Converter",
    desc: "Convert between Unix timestamps and human-readable dates",
    icon: "🕐",
    category: CATEGORIES.utility,
    seoTitle: "Unix Timestamp Converter Free — Online Tool",
    seoDesc: "Free Unix timestamp converter online. Convert Unix timestamps to dates and dates to Unix timestamps. Supports UTC and local time. 100% browser-based.",
    seoKeywords: ["unix timestamp converter", "unix to date", "date to unix", "timestamp converter online", "epoch converter"],
    description: "Convert between Unix timestamps (seconds since Jan 1, 1970) and human-readable dates. Supports both directions: Unix→Date and Date→Unix. Choose UTC or local time output. Essential for developers working with APIs, databases, and logging systems.",
    howToUse: [
      { heading: "Choose conversion mode", text: "Select 'Unix → Date' to convert timestamps, or 'Date → Unix' to convert dates." },
      { heading: "Enter timestamps or dates", text: "Paste Unix timestamps (one per line) or dates in YYYY-MM-DD HH:mm:ss format." },
      { heading: "Select time zone", text: "Choose UTC or local time for output. Optionally add UTC label." },
      { heading: "Convert", text: "Click Convert. Results appear in the output panel." },
    ],
    useCases: [
      { title: "API debugging", text: "Convert API timestamps to readable dates for debugging and logging." },
      { title: "Database queries", text: "Convert dates to Unix timestamps for SQL queries and database operations." },
      { title: "Log analysis", text: "Convert log timestamps to local time for easier analysis." },
    ],
    faq: [
      { q: "What is a Unix timestamp?", a: "A Unix timestamp is the number of seconds that have elapsed since January 1, 1970 (UTC). It's widely used in programming and databases." },
      { q: "Does it handle milliseconds?", a: "This tool expects seconds. For millisecond timestamps, divide by 1000 first." },
      { q: "What time zone is used?", a: "You can choose UTC or local time. UTC is the standard for Unix timestamps." },
    ],
    relatedTools: ["time-between-dates", "discord-timestamp", "seconds-to-time"],
  },

  "discord-timestamp": {
    title: "Discord Timestamp Generator",
    desc: "Generate Discord timestamp strings from dates",
    icon: "💬",
    category: CATEGORIES.utility,
    seoTitle: "Discord Timestamp Generator Free — Online Tool",
    seoDesc: "Free Discord timestamp generator online. Create Discord timestamp strings (<t:unix:format>) from dates. Supports all Discord formats. 100% browser-based.",
    seoKeywords: ["discord timestamp generator", "discord time format", "discord epoch", "discord date format", "discord embed timestamp"],
    description: "Generate Discord timestamp strings from dates. Discord uses a special format (<t:unix:format>) to display timestamps that automatically adjust to each user's local time zone. Supports all 7 Discord timestamp formats: short time, long time, short date, long date, short datetime, long datetime, and relative time.",
    howToUse: [
      { heading: "Enter dates", text: "Type or paste dates in YYYY-MM-DD HH:mm:ss format (one per line)." },
      { heading: "Choose format", text: "Select a Discord timestamp format from the dropdown." },
      { heading: "Generate", text: "Click Generate. Copy the Discord timestamp strings." },
      { heading: "Use in Discord", text: "Paste the timestamp strings in Discord messages. They'll display as formatted times." },
    ],
    useCases: [
      { title: "Discord bots", text: "Generate timestamps for bot embed messages and responses." },
      { title: "Event announcements", text: "Create timestamps for event announcements that show in each user's local time." },
      { title: "Moderation logs", text: "Add timestamps to moderation logs that are readable in any time zone." },
    ],
    faq: [
      { q: "What format should I use?", a: "Use 'F' (long datetime) for most cases. Use 'R' (relative time) for '2 hours ago' style display." },
      { q: "Does Discord need UTC?", a: "Yes. This tool treats input as UTC by default. Enable 'Treat input as local time' for local time input." },
      { q: "Where do I use these timestamps?", a: "In any Discord message, embed, or webhook. Discord automatically renders them as formatted timestamps." },
    ],
    relatedTools: ["unix-to-date", "time-between-dates"],
  },

  "seconds-to-time": {
    title: "Seconds to Time Converter",
    desc: "Convert seconds to HH:MM:SS time format",
    icon: "⏱️",
    category: CATEGORIES.utility,
    seoTitle: "Seconds to Time Converter Free — Online Tool",
    seoDesc: "Free seconds to time converter online. Convert seconds to HH:MM:SS format. Optional zero-padding. 100% browser-based.",
    seoKeywords: ["seconds to time", "seconds to hh:mm:ss", "convert seconds to time", "time format converter", "seconds calculator"],
    description: "Convert seconds to HH:MM:SS time format. Useful for converting durations, video lengths, and time intervals. Optionally pad with zeros (00:05:30 instead of 0:5:30). Supports batch conversion of multiple values.",
    howToUse: [
      { heading: "Enter seconds", text: "Type or paste seconds values (one per line)." },
      { heading: "Choose padding", text: "Enable 'Pad with zeros' for two-digit format (00:05:30). Disable for minimal format (0:5:30)." },
      { heading: "Convert", text: "Click Convert. Results appear in HH:MM:SS format." },
    ],
    useCases: [
      { title: "Video editing", text: "Convert video durations from seconds to time format for editing software." },
      { title: "Audio metadata", text: "Format track lengths for audio file metadata and playlists." },
      { title: "Data export", text: "Convert time values in datasets from seconds to readable time format." },
    ],
    faq: [
      { q: "What is the maximum value?", a: "No fixed maximum. The tool handles any positive integer." },
      { q: "Does it support milliseconds?", a: "This tool expects whole seconds. For milliseconds, divide by 1000 first or use a dedicated milliseconds tool." },
      { q: "Why use zero-padding?", a: "Zero-padding ensures consistent column width in tables and makes time values easier to read." },
    ],
    relatedTools: ["time-to-seconds", "unix-to-date"],
  },

  "time-between-dates": {
    title: "Time Between Dates Calculator",
    desc: "Calculate duration between two dates",
    icon: "📅",
    category: CATEGORIES.utility,
    seoTitle: "Time Between Dates Calculator Free — Online Tool",
    seoDesc: "Free time between dates calculator online. Calculate duration between two dates in days, hours, minutes, or auto mode. 100% browser-based.",
    seoKeywords: ["time between dates", "date difference calculator", "days between dates", "date duration calculator", "time span calculator"],
    description: "Calculate the duration between two dates. Supports multiple output units: auto (years, months, days), days, hours, minutes, or seconds. Useful for project planning, age calculation, and deadline tracking.",
    howToUse: [
      { heading: "Enter start date", text: "Select or type the start date in YYYY-MM-DD format." },
      { heading: "Enter end date", text: "Select or type the end date in YYYY-MM-DD format." },
      { heading: "Choose output unit", text: "Select 'Auto' for years/months/days, or choose a specific unit (days, hours, etc.)." },
      { heading: "Calculate", text: "Click Calculate. The duration appears in the selected unit." },
    ],
    useCases: [
      { title: "Project planning", text: "Calculate project duration and track deadlines." },
      { title: "Age calculation", text: "Calculate exact age in years, months, and days." },
      { title: "Event planning", text: "Count days until an event or since an event." },
    ],
    faq: [
      { q: "Does it include the end date?", a: "The calculation counts full days between dates. The end date is not counted as a full day." },
      { q: "Can I calculate negative durations?", a: "The tool always returns a positive duration. If end date is before start date, it swaps them automatically." },
      { q: "What is 'Auto' mode?", a: "Auto mode breaks down the duration into years, months, and days for human-readable output." },
    ],
    relatedTools: ["unix-to-date", "leap-year", "date-age-calculator"],
  },

  "cron-parser": {
    title: "Cron Expression Parser",
    desc: "Parse and explain cron expressions",
    icon: "⏰",
    category: CATEGORIES.dev,
    seoTitle: "Cron Expression Parser Free — Online Tool",
    seoDesc: "Free cron expression parser online. Parse and explain cron expressions for crontab. Supports all standard cron formats. 100% browser-based.",
    seoKeywords: ["cron parser", "crontab guru", "cron expression decoder", "cron format explainer", "cron schedule parser"],
    description: "Parse and explain cron expressions. Cron is a time-based job scheduler in Unix-like operating systems. This tool helps you understand cron expressions by breaking down each field (minute, hour, day, month, weekday) and explaining what the cron job will do.",
    howToUse: [
      { heading: "Enter cron expression", text: "Type or paste a cron expression (e.g., '0 * * * *' for every hour)." },
      { heading: "Parse", text: "Click Parse. The tool explains each field and shows what the cron job does." },
      { heading: "Check examples", text: "Use the example cron expressions in the help text to learn the format." },
    ],
    useCases: [
      { title: "Server administration", text: "Understand cron jobs when setting up scheduled tasks on Linux servers." },
      { title: "CI/CD pipelines", text: "Configure scheduled builds and deployments in Jenkins, GitLab CI, or GitHub Actions." },
      { title: "Database backups", text: "Set up automated database backup schedules using cron expressions." },
    ],
    faq: [
      { q: "What is a cron expression?", a: "A cron expression is a string of 5 fields: minute, hour, day of month, month, day of week. Each field can be *, a number, a range, or a step value." },
      { q: "Does it support special strings?", a: "This tool supports standard 5-field cron expressions. Special strings like '@daily' are not supported yet." },
      { q: "Where do I use cron expressions?", a: "In crontab files on Linux/Unix systems, and in CI/CD tools like Jenkins, GitLab, and GitHub Actions." },
    ],
    relatedTools: ["unix-to-date", "time-between-dates"],
  },

  "leap-year": {
    title: "Leap Year Checker",
    desc: "Check if years are leap years",
    icon: "📆",
    category: CATEGORIES.utility,
    seoTitle: "Leap Year Checker Free — Online Tool",
    seoDesc: "Free leap year checker online. Check if years are leap years. Supports batch checking of multiple years. 100% browser-based.",
    seoKeywords: ["leap year checker", "is leap year", "leap year calculator", "leap year list", "gregorian calendar leap year"],
    description: "Check if one or multiple years are leap years. A leap year has 366 days instead of 365, with February 29 as the extra day. Leap years are divisible by 4, except for years divisible by 100 but not by 400.",
    howToUse: [
      { heading: "Enter years", text: "Type or paste years (one per line). Supports batch checking." },
      { heading: "Check", text: "Click Check. Results show which years are leap years." },
    ],
    useCases: [
      { title: "Date calculations", text: "Verify if a year is a leap year when calculating dates and durations." },
      { title: "Payroll systems", text: "Check if February has 28 or 29 days for payroll calculations." },
      { title: "Event planning", text: "Plan events that occur every 4 years (like leap day celebrations)." },
    ],
    faq: [
      { q: "What is a leap year?", a: "A leap year is a year with 366 days instead of 365. The extra day (February 29) keeps our calendar aligned with Earth's orbit." },
      { q: "Why are century years special?", a: "Century years (like 1900) are NOT leap years unless divisible by 400 (like 2000). This corrects for over-correction in the 4-year rule." },
      { q: "When is the next leap year?", a: "2024, 2028, 2032, etc. (every 4 years, with century year exceptions)." },
    ],
    relatedTools: ["time-between-dates", "unix-to-date"],
  },

  // ==================== List Tools ====================
  "shuffle-lines": {
    title: "Shuffle Lines",
    desc: "Randomize the order of lines in text",
    icon: "🔀",
    category: CATEGORIES.text,
    seoTitle: "Shuffle Lines Free — Online Text Tool",
    seoDesc: "Free shuffle lines online tool. Randomize the order of lines in text. Preserve or remove empty lines. 100% browser-based.",
    seoKeywords: ["shuffle lines", "randomize lines", "random line order", "shuffle text lines", "randomize text order"],
    description: "Randomize the order of lines in text using Fisher-Yates shuffle algorithm. Useful for randomizing lists, creating fair team assignments, or generating random orderings. Optionally preserve or remove empty lines.",
    howToUse: [
      { heading: "Paste your text", text: "Type or paste text with multiple lines." },
      { heading: "Choose options", text: "Enable 'Preserve empty lines' to keep blank lines in the shuffled output." },
      { heading: "Shuffle", text: "Click Shuffle. The lines are randomized." },
      { heading: "Copy result", text: "Copy the shuffled text or download as a file." },
    ],
    useCases: [
      { title: "Team assignments", text: "Randomly assign people to teams or tasks." },
      { title: "Playlist ordering", text: "Shuffle a playlist or reading list for variety." },
      { title: "Sampling", text: "Randomly order a list before selecting a sample." },
    ],
    faq: [
      { q: "Is the shuffle truly random?", a: "Yes. This tool uses the Fisher-Yates shuffle algorithm, which produces uniform random permutations." },
      { q: "Can I shuffle comma-separated values?", a: "This tool shuffles lines. For comma-separated values, convert to lines first (one value per line), shuffle, then convert back." },
      { q: "Does it preserve line breaks?", a: "Yes. Each line is treated as a unit and shuffled as a whole." },
    ],
    relatedTools: ["sort-lines", "unique-lines"],
  },

  "sort-lines": {
    title: "Sort Lines",
    desc: "Sort lines alphabetically, numerically, or by length",
    icon: "📝",
    category: CATEGORIES.text,
    seoTitle: "Sort Lines Free — Online Text Tool",
    seoDesc: "Free sort lines online tool. Sort lines alphabetically, numerically, or by length. Remove duplicates. Case-insensitive option. 100% browser-based.",
    seoKeywords: ["sort lines", "alphabetize lines", "sort text lines", "line sorter", "text line sorter"],
    description: "Sort lines in text alphabetically (A→Z or Z→A), numerically, or by string length. Remove duplicates during sorting. Case-insensitive option available. Essential for organizing lists, cleaning data, and preparing text for analysis.",
    howToUse: [
      { heading: "Paste your text", text: "Type or paste text with multiple lines." },
      { heading: "Choose sort options", text: "Select direction (ascending/descending), sort type (alphabetical/numeric/length), and case sensitivity." },
      { heading: "Remove duplicates (optional)", text: "Enable 'Remove duplicates' to deduplicate while sorting." },
      { heading: "Sort", text: "Click Sort. The sorted lines appear in the output." },
    ],
    useCases: [
      { title: "Data cleaning", text: "Sort and deduplicate lists of emails, URLs, or product codes." },
      { title: "Code organization", text: "Sort import statements, function lists, or configuration keys." },
      { title: "Content preparation", text: "Organize outlines, bibliographies, or reference lists alphabetically." },
    ],
    faq: [
      { q: "What is 'numeric' sort?", a: "Numeric sort parses each line as a number (if possible) and sorts by value. Lines that can't be parsed are sorted alphabetically." },
      { q: "Does case-insensitive sort work with non-English characters?", a: "Yes. The tool uses Unicode case folding, which handles accented characters correctly." },
      { q: "Can I sort by multiple criteria?", a: "This tool sorts by one criterion at a time. For multi-criteria sorting, sort multiple times in reverse priority order." },
    ],
    relatedTools: ["shuffle-lines", "unique-lines", "remove-duplicate-lines"],
  },

  "unique-lines": {
    title: "Find Unique Lines",
    desc: "Extract lines that appear exactly once",
    icon: "🔍",
    category: CATEGORIES.text,
    seoTitle: "Find Unique Lines Free — Online Text Tool",
    seoDesc: "Free find unique lines online tool. Extract lines that appear exactly once. Case-sensitive option. Count mode available. 100% browser-based.",
    seoKeywords: ["unique lines", "find unique lines", "extract unique lines", "lines that appear once", "text deduplication"],
    description: "Extract lines that appear exactly once in a text. Lines that appear multiple times are excluded. Useful for finding singletons in data, identifying unique entries, and cleaning lists. Supports case-sensitive and case-insensitive comparison.",
    howToUse: [
      { heading: "Paste your text", text: "Type or paste text with multiple lines." },
      { heading: "Choose options", text: "Enable 'Case-sensitive comparison' to treat 'Apple' and 'apple' as different. Enable 'Count only' to see the number of unique lines without listing them." },
      { heading: "Find Unique", text: "Click Find Unique. Unique lines (or count) appear in output." },
    ],
    useCases: [
      { title: "Data analysis", text: "Find unique entries in datasets, logs, or survey responses." },
      { title: "List cleaning", text: "Extract unique items from a list that has duplicates." },
      { title: "Debugging", text: "Find unique error messages or log entries that appear only once." },
    ],
    faq: [
      { q: "What does 'appear exactly once' mean?", a: "A line is 'unique' if it appears exactly one time in the input. Lines that appear 2+ times are excluded." },
      { q: "How is this different from 'Remove Duplicates'?", a: " 'Remove Duplicates' keeps one copy of each line. 'Find Unique' only keeps lines that have NO duplicates." },
      { q: "Does it preserve original order?", a: "Yes. Unique lines are returned in the order they first appeared in the input." },
    ],
    relatedTools: ["remove-duplicate-lines", "sort-lines", "shuffle-lines"],
  },

  // ==================== P1/P2 aggregate workbenches ====================
  "content-studio": {
    title: "Content Studio",
    desc: "Extract text, regex, Markdown TOC, dates, SQL inserts, social copy and HTTP codes",
    icon: "📝",
    badge: "Studio",
    category: CATEGORIES.text,
    seoTitle: "Content Studio Free — Regex, Text Extract, Markdown, Dates & SQL Online",
    seoDesc: "Free content workbench: extract emails/phones/URLs, regex test, Markdown TOC, date tools, CSV/JSON to SQL, post splitting and HTTP codes. All local.",
    seoKeywords: ["regex tester online free", "extract email from text online", "markdown toc generator free", "csv to sql insert online", "count characters social media free", "working days calculator online", "http status code reference", "mask pii in text free"],
    description: "An eight-tool text workbench: extract or mask emails, phones, URLs and more; test regular expressions with a pattern library; generate a Markdown table of contents and list links; format dates, add business days and show a world clock; convert CSV or JSON into SQL INSERT statements; check social character limits and split threads; look up HTTP status codes; and generate .gitignore files and Base32. Everything runs in your browser.",
    howToUse: [
      { heading: "Paste text", text: "Enter your text once at the top — every tool operates on the same input." },
      { heading: "Choose a tool", text: "Switch between Extract, Regex, Markdown, Dates, SQL, Social, HTTP and Encode." },
      { heading: "Copy the result", text: "Copy matches, masked text, TOC, SQL or thread parts directly to the clipboard." },
    ],
    useCases: [
      { title: "Privacy cleanup", text: "Find and mask personal data in pasted text before sharing it." },
      { title: "Developer text work", text: "Test regexes, convert data to SQL INSERTs and check HTTP codes in one place." },
      { title: "Content planning", text: "Build a Markdown TOC, count reading time and split long posts into threads." },
    ],
    faq: [
      { q: "Is my text uploaded?", a: "No. Every operation is a local function in your browser. Nothing is sent anywhere." },
      { q: "Is text masked permanently?", a: "Only in the output you copy. The original text in the textarea is unchanged until you replace it." },
      { q: "How accurate is PII detection?", a: "It uses pattern matching, so it can miss unusual formats and flag false positives. Always review the result before sharing." },
    ],
    relatedTools: ["regex", "text-formatter", "string-statistic", "counter"],
  },

  "calculators": {
    title: "Business & Finance Calculators",
    desc: "Mortgage, CAGR, SIP, inflation, margins, break-even, VAT, BMI and more",
    icon: "🧮",
    badge: "Studio",
    category: CATEGORIES.utility,
    seoTitle: "Business & Finance Calculators Free — Mortgage, CAGR, ROI, VAT & More",
    seoDesc: "Free calculators: compound interest, mortgage, EMI, SIP, CAGR, inflation, ROI, margin, break-even, runway, VAT, BMI and tip split. No tracking.",
    seoKeywords: ["mortgage calculator free online", "cagr calculator online", "sip calculator free", "gross margin calculator", "break even calculator online", "vat calculator free online", "compound interest calculator browser", "bmi calculator no signup"],
    description: "One page with three calculator groups: financial (compound interest, CAGR, mortgage, SIP, inflation, EMI, ROI), business (gross margin, break-even, runway, hourly rate, VAT and discount) and life/practical (BMI, BMR/TDEE, body fat, tip split, fuel cost). Values update as you type and everything runs locally.",
    howToUse: [
      { heading: "Pick a group", text: "Choose Financial, Business or Life & practical." },
      { heading: "Pick a calculator", text: "Select the specific formula from the left-hand list." },
      { heading: "Enter values", text: "Fill the number fields. Results update instantly." },
    ],
    useCases: [
      { title: "Loan planning", text: "Compare monthly payments and total interest for a mortgage or EMI." },
      { title: "Pricing decisions", text: "Find gross margin, break-even units and contribution per unit." },
      { title: "Quick everyday math", text: "Split a bill, estimate fuel cost or check BMI." },
    ],
    faq: [
      { q: "Is this financial or tax advice?", a: "No. These are arithmetic tools for planning. Verify assumptions and consult a professional for real decisions." },
      { q: "Which currency is used?", a: "None — values are unitless numbers. Apply your own currency consistently." },
      { q: "Are my inputs stored?", a: "No. Everything stays in this tab and resets on reload." },
    ],
    relatedTools: ["percentage-calculator", "unit-converter", "byte-converter", "tip-calculator"],
  },

  "invoice-studio": {
    title: "Invoice & Document Studio",
    desc: "Create invoices, receipts, quotes, purchase orders and 5 more as PDF",
    icon: "🧾",
    badge: "Studio",
    category: CATEGORIES.generator,
    seoTitle: "Invoice Generator Free — 9 Business Document Templates to PDF",
    seoDesc: "Free invoice generator: invoices, receipts, quotes, purchase orders, credit notes, expense reports and packing slips. Clean A4 PDF, no watermark.",
    seoKeywords: ["free invoice generator online", "invoice maker no signup", "receipt generator pdf free", "quotation template online free", "purchase order generator free", "credit note maker online", "proforma invoice generator free", "expense report template pdf"],
    description: "Nine business document templates — invoice, receipt, quote, purchase order, credit note, pro forma invoice, expense report, packing slip and bill. Fill in parties, line items, tax and notes, then download a clean A4 PDF generated entirely in your browser. No account, no watermark, no upload.",
    howToUse: [
      { heading: "Pick a document type", text: "Choose from nine templates at the top of the page." },
      { heading: "Fill the details", text: "Enter your company, client, line items, tax rate and notes." },
      { heading: "Download", text: "Click Download PDF. The file is assembled locally and handed straight to you." },
    ],
    useCases: [
      { title: "Freelancers", text: "Send a professional invoice or quote without paying for accounting software." },
      { title: "Small businesses", text: "Produce receipts, purchase orders and packing slips on the fly." },
      { title: "Expense tracking", text: "Summarize team expenses into a shareable PDF report." },
    ],
    faq: [
      { q: "Is my data uploaded?", a: "No. The PDF is assembled in your browser with pdf-lib. Nothing is sent to a server." },
      { q: "Is this accounting software?", a: "No. It is a document template generator. Check tax and invoicing rules for your jurisdiction." },
      { q: "Can I add a company logo?", a: "Not in this version. Text-based parties, items and notes are supported." },
    ],
    relatedTools: ["pdf-workbench", "signature-maker", "fake-data-generator"],
  },

  "design-studio": {
    title: "Design Studio",
    desc: "CSS generators, palettes, social sizes, mockup frames and SVG icons",
    icon: "🎨",
    badge: "Studio",
    category: CATEGORIES.generator,
    seoTitle: "Design Studio Free — CSS Generator, Color Palette, Mockup & SVG Icons",
    seoDesc: "Free design workbench: gradients, box shadows, clip-paths, border radius, WCAG color palettes, social image presets, mockup frames and SVG icons.",
    seoKeywords: ["css gradient generator free", "box shadow generator online", "color palette generator free", "wcag contrast checker online", "social media image size chart", "screenshot mockup generator free", "svg icon generator online", "clip path generator css"],
    description: "A design utility workbench: generate CSS gradients, box shadows, border radii and clip-paths; build analogous/complementary/triadic/tetradic palettes from a base hue with a WCAG contrast check; look up social and app icon size presets; wrap a screenshot in browser/phone/tablet mockup frames; and generate simple SVG icons for download. Everything is local.",
    howToUse: [
      { heading: "Pick a tab", text: "Choose CSS, Palette, Sizes, Mockup or SVG." },
      { heading: "Adjust values", text: "Use pickers and sliders — the preview and output update live." },
      { heading: "Copy or download", text: "Copy the CSS/HTML, or download a generated SVG." },
    ],
    useCases: [
      { title: "Front-end styling", text: "Produce CSS snippets without memorizing gradient/shadow syntax." },
      { title: "Brand exploration", text: "Try harmonized palettes and check text contrast immediately." },
      { title: "Asset prep", text: "Look up exact platform sizes and generate placeholder app icons." },
    ],
    faq: [
      { q: "Is my data uploaded?", a: "No. Every generator is a local function; nothing leaves your browser." },
      { q: "Is the contrast check certification?", a: "No. It computes the WCAG ratio for the two colors you enter. Check all your color pairs and contexts." },
      { q: "Can the mockup embed a local image?", a: "Use an image URL, or paste a data URL. The tool does not upload your file." },
    ],
    relatedTools: ["gradient-generator", "color-contrast", "image-color-palette", "svg-editor"],
  },

  "batch-image": {
    title: "Batch Image Processor",
    desc: "Resize, convert, compress, filter or generate app-icon sets from many images",
    icon: "🖼️",
    badge: "Studio",
    category: CATEGORIES.image,
    seoTitle: "Batch Image Processor Free — Resize, Convert & Compress Many Images",
    seoDesc: "Free batch image editor: resize, convert PNG/JPEG/WebP, compress, apply filters and generate app icon sets. Download all as one ZIP. No upload.",
    seoKeywords: ["batch image resize online free", "convert many images to webp", "batch compress images browser", "app icon size generator free", "bulk image filter online", "resize multiple images no upload", "batch image to zip free"],
    description: "Add multiple images and process them all in one pass: resize to a width/height, convert between PNG/JPEG/WebP, compress with a quality setting, apply a simple filter, or generate an app-icon size set (16 to 1024px). Results are packed into a ZIP and downloaded. Everything runs locally in your browser.",
    howToUse: [
      { heading: "Add images", text: "Choose or drag in multiple PNG/JPEG/WebP/GIF images." },
      { heading: "Choose an operation", text: "Resize, Format, Compress, Iconset or Filter, then set the options." },
      { heading: "Download the ZIP", text: "Processed images are packed with new names and downloaded in one file." },
    ],
    useCases: [
      { title: "Web assets", text: "Convert a folder of screenshots to WebP at a consistent width." },
      { title: "App submission", text: "Generate all eight icon sizes from one source image." },
      { title: "Email attachments", text: "Compress a batch of photos with a chosen quality setting." },
    ],
    faq: [
      { q: "Are my images uploaded?", a: "No. Canvas does the transforms and the ZIP is built locally. Nothing is sent to a server." },
      { q: "Does resizing preserve transparency?", a: "PNG and WebP preserve alpha. Converting transparent PNG to JPEG fills with black because JPEG has no alpha." },
      { q: "How many images can I process?", a: "There is no fixed cap, but all images are held in browser memory. Very large batches may be slow or hit memory limits." },
    ],
    relatedTools: ["image-resize", "image-convert", "image-compress", "file-toolbox", "photo-collage-maker"],
  },

  "dev-playground": {
    title: "Dev Playground",
    desc: "CIDR calculator, sandboxed HTML preview, mock data and image conversion",
    icon: "🛠️",
    badge: "Studio",
    category: CATEGORIES.dev,
    seoTitle: "Dev Playground Free — IP Calculator, HTML Sandbox & Mock Data Generator",
    seoDesc: "Free developer playground: IPv4 CIDR calculator, HTML/CSS/JS preview, mock JSON/CSV/SQL data and image format conversion. All local, no upload.",
    seoKeywords: ["cidr calculator online free", "ip subnet calculator browser", "html sandbox preview online", "mock data generator json csv free", "fake data generator sql online", "image format converter browser free", "network subnet calculator no signup"],
    description: "A small developer workbench: compute IPv4 subnet details (network, mask, first/last usable, broadcast, host count), preview HTML/CSS/JS inside a sandboxed iframe, generate mock JSON/CSV/SQL rows from selectable fields, and convert a single image between PNG/JPEG/WebP. Everything is local.",
    howToUse: [
      { heading: "Pick a tool", text: "IP, Playground, Mock or Imgconvert." },
      { heading: "Enter values", text: "An IP and prefix, HTML code, mock fields and row count, or an image." },
      { heading: "Use the output", text: "Copy the data, run the preview or download the converted image." },
    ],
    useCases: [
      { title: "Network planning", text: "Work out the usable host range for a subnet before configuring it." },
      { title: "Quick prototypes", text: "Try an HTML/CSS snippet in a sandboxed frame without setting up a project." },
      { title: "Test fixtures", text: "Generate mock JSON, CSV or SQL INSERT rows for development." },
    ],
    faq: [
      { q: "Is the preview safe?", a: "It runs in an iframe with sandbox=\"allow-scripts\" — no same-origin access, cookies or parent frame. Still, only paste code you trust: it runs in your browser." },
      { q: "Is my data uploaded?", a: "No. All tools are local functions and the image conversion uses Canvas." },
      { q: "Does the IP tool support IPv6?", a: "No — IPv4 CIDR only." },
    ],
    relatedTools: ["ip-calc", "ip-radix", "fake-data-generator", "html-visual-editor", "free-ai-api-finder"],
  },

  // ==================== Audio Tools ====================
  "audio-studio": {
    title: "Audio Studio",
    desc: "Trim, normalize, remove silence and convert audio locally",
    icon: "🎧",
    badge: "Studio",
    category: CATEGORIES.utility,
    seoTitle: "Audio Studio Free — Trim, Normalize & Clean Audio Online",
    seoDesc: "Free audio studio: trim, volume, fade, reverse, speed, silence removal, stereo-to-mono and loudness normalization. Podcast presets. No upload.",
    seoKeywords: [
      "audio editor online free",
      "remove silence from audio free",
      "audio normalize online no upload",
      "trim mp3 online browser",
      "podcast audio cleaner free",
      "change audio speed online",
      "stereo to mono converter free",
      "local audio waveform editor",
    ],
    description: "A complete in-browser audio workbench. Load an MP3, WAV, M4A or OGG file and stack operations: trim, volume, fade in/out, reverse, speed, silence removal, stereo-to-mono and level normalization. One-click podcast and voiceover presets clean long silences and normalize level. Everything is decoded and processed locally — no file is uploaded.",
    howToUse: [
      { heading: "Load audio", text: "Choose or drop an audio file. It is decoded locally and the waveform appears instantly." },
      { heading: "Pick a preset or build a stack", text: "Apply a podcast/voiceover preset, or add operations one by one and edit their values." },
      { heading: "Preview", text: "Compare the source and result waveforms, duration, peak and RMS levels." },
      { heading: "Export", text: "Download the processed audio as a 16-bit PCM WAV file." },
    ],
    useCases: [
      { title: "Podcast cleanup", text: "Cut long silences and normalize loudness before publishing an episode." },
      { title: "Voiceover prep", text: "Remove dead air, boost level and add micro fades in one pass." },
      { title: "Quick edits", text: "Trim a clip, reverse a sample, slow down audio or mix stereo to mono without installing software." },
    ],
    faq: [
      { q: "Is my audio uploaded?", a: "No. Decoding and every edit happen in your browser. The file never leaves your device." },
      { q: "What is the output format?", a: "Output is always 16-bit PCM WAV, which is universally supported. Input formats depend on what your browser can decode (usually MP3, WAV, M4A, OGG).", },
      { q: "Is loudness normalization broadcast-grade LUFS?", a: "No. It targets an approximate dBFS level (RMS or peak), not a certified LUFS measurement. Use a dedicated loudness meter for strict delivery specs." },
      { q: "Does changing speed preserve pitch?", a: "No. Speed is implemented by resampling, so pitch changes with it. There is no time-stretch / phase vocoder." },
      { q: "Is it really free?", a: "Yes. No account, no watermark, no limits beyond your browser's memory for large files." },
    ],
    relatedTools: ["tts", "video-compress", "create-gif"],
  },

  // ==================== CSV Tools ====================
  "csv-studio": {
    title: "CSV Studio",
    desc: "Profile, clean, chart and export CSV files locally",
    icon: "📊",
    badge: "Studio",
    category: CATEGORIES.converter,
    seoTitle: "CSV Studio Free — Analyze, Clean & Chart CSV Online",
    seoDesc: "Free CSV studio online. Profile columns, detect types and PII, find duplicates and missing values, clean data and export. 100% in your browser, no upload.",
    seoKeywords: [
      "csv analyzer online free",
      "csv cleaner no upload",
      "csv profiler browser",
      "detect PII in csv free",
      "csv duplicate rows finder",
      "csv chart generator online",
      "clean csv data free tool",
    ],
    description: "Upload or paste a CSV file to see column types, statistics, missing values, duplicate rows and possible personal data. Apply cleanup operations (trim, dedupe, drop empty rows, normalize headers) and export the result. Everything runs locally in your browser — no file is uploaded.",
    howToUse: [
      { heading: "Load a CSV", text: "Choose a CSV/TSV file or paste CSV text. The delimiter is detected automatically." },
      { heading: "Review the profile", text: "See inferred column types, filled/missing counts, unique values, samples and any PII warnings." },
      { heading: "Clean", text: "Toggle cleanup operations and preview the resulting row count." },
      { heading: "Export", text: "Download the cleaned CSV or copy it to the clipboard." },
    ],
    useCases: [
      { title: "Data QA", text: "Spot missing values and duplicates before importing a CSV into another system." },
      { title: "Privacy review", text: "Detect email, phone, IP, SSN or card-number columns before sharing a dataset." },
      { title: "Spreadsheet cleanup", text: "Trim whitespace, normalize headers and drop empty rows in one pass." },
    ],
    faq: [
      { q: "Is my CSV uploaded to a server?", a: "No. Parsing, profiling and cleaning all happen in your browser. Nothing is uploaded." },
      { q: "Which delimiters are supported?", a: "Comma, semicolon, tab and pipe. The delimiter is detected from the first row automatically." },
      { q: "What is PII detection?", a: "The tool flags columns that look like email addresses, phone numbers, IP addresses, US SSNs or card numbers so you can mask them before sharing." },
      { q: "Is it really free?", a: "Yes. No account, no watermark, no daily limits. The only limit is your browser's memory for very large files." },
      { q: "Does it work offline?", a: "Yes, after the first visit the app code is cached and the tool keeps working without a network connection." },
    ],
    relatedTools: ["csv-to-json", "json-to-csv", "csv-to-tsv", "change-csv-separator", "find-incomplete-csv", "merge-csv-files"],
  },

  "csv-to-json": {
    title: "CSV to JSON Converter",
    desc: "Convert CSV data to JSON format",
    icon: "📊",
    category: CATEGORIES.converter,
    seoTitle: "CSV to JSON Converter Free — Online Tool",
    seoDesc: "Free CSV to JSON converter online. Convert CSV data to JSON array of objects or array of arrays. Custom delimiter support. 100% browser-based.",
    seoKeywords: ["csv to json", "convert csv to json", "csv to json online", "csv json converter", "csv to json array"],
    description: "Convert CSV (Comma-Separated Values) data to JSON format. Supports two output formats: array of objects (each row is an object with column names as keys) or array of arrays (first row as headers). Custom delimiter support (comma, semicolon, tab, pipe).",
    howToUse: [
      { heading: "Paste CSV data", text: "Type or paste CSV data with headers in the first row." },
      { heading: "Choose options", text: "Select output format (objects or arrays) and delimiter (comma, semicolon, tab, pipe)." },
      { heading: "Convert", text: "Click Convert. The JSON output appears, formatted with 2-space indentation." },
      { heading: "Copy or download", text: "Copy the JSON or download as a .json file." },
    ],
    useCases: [
      { title: "API development", text: "Convert CSV data from spreadsheets to JSON for API requests and responses." },
      { title: "Data migration", text: "Transform CSV exports from legacy systems to JSON for modern applications." },
      { title: "Web development", text: "Convert CSV data to JSON for use in JavaScript applications and frontend frameworks." },
    ],
    faq: [
      { q: "What delimiter should I use?", a: "Comma (,) is standard for CSV. Semicolon (;) is common in European Excel exports. Tab is used for TSV files." },
      { q: "Does it handle quoted values?", a: "Yes. The tool handles quoted values (e.g., 'Value with, comma') correctly." },
      { q: "What format should I choose?", a: "Use 'objects' format for most cases (easier to work with in JavaScript). Use 'arrays' format for minimal output or when processing with other tools." },
    
      { q: "Is it safe to convert a CSV containing customer data?", a: "Yes. Parsing and conversion happen in your browser; the file contents are not transmitted." },],
    relatedTools: ["json-to-csv", "change-csv-separator"],
  },

  // ==================== JSON Tools ====================
  "json-studio": {
    title: "JSON Studio",
    desc: "Format, validate, explore and convert JSON locally",
    icon: "🧩",
    badge: "Studio",
    category: CATEGORIES.json,
    seoTitle: "JSON Studio Free — Format, Validate, Explore & Convert JSON",
    seoDesc: "Free JSON studio: format, validate, tree view, infer schema, generate TypeScript interfaces, run JSONPath queries and diff JSON. Browser-based.",
    seoKeywords: [
      "json studio online free",
      "json tree viewer no upload",
      "json schema generator free",
      "json to typescript online",
      "jsonpath tester browser",
      "json diff tool free",
      "json validator formatter studio",
    ],
    description: "A complete JSON workbench: format and validate JSON, explore it as a collapsible tree, infer a JSON Schema, generate TypeScript interfaces, run JSONPath queries and compare two documents. Everything happens locally in your browser — nothing is uploaded.",
    howToUse: [
      { heading: "Paste JSON", text: "Enter or paste JSON. Validity is checked instantly." },
      { heading: "Explore", text: "Switch between Format, Tree, Schema & TS, JSONPath and Diff tabs." },
      { heading: "Query or compare", text: "Use JSONPath like $.items[*].name, or paste a second JSON in the Diff tab." },
      { heading: "Copy results", text: "Copy formatted JSON, schema output or TypeScript interfaces." },
    ],
    useCases: [
      { title: "API development", text: "Inspect a response, infer its shape and generate TypeScript types." },
      { title: "Data extraction", text: "Pull specific fields out of large JSON with JSONPath queries." },
      { title: "Config review", text: "Diff two config files to see exactly what changed." },
    ],
    faq: [
      { q: "Is my JSON uploaded?", a: "No. All parsing, schema inference, queries and diffs run in your browser." },
      { q: "What JSONPath syntax is supported?", a: "A practical subset: dot notation ($.a.b), array indexes ($[0]), wildcards ($[*]) and combinations such as $.items[*].name." },
      { q: "Does it generate real TypeScript interfaces?", a: "Yes, it infers an interface from your JSON sample, including optional fields when a field is missing in some objects." },
      { q: "Is it really free?", a: "Yes. No account, no watermark, no daily limits." },
      { q: "Does it work offline?", a: "Yes, after the first visit the app is cached and works without a connection." },
    ],
    relatedTools: ["json-formatter", "json-validator", "json-comparison", "sort-json", "json-to-csv", "json-schema-validator", "json-to-typescript-zod"],
  },

  "json-to-csv": {
    title: "JSON to CSV Converter",
    desc: "Convert JSON data to CSV format",
    icon: "📋",
    category: CATEGORIES.converter,
    seoTitle: "JSON to CSV Converter Free — Online Tool",
    seoDesc: "Free JSON to CSV converter online. Convert JSON array of objects to CSV format. Custom delimiter support. 100% browser-based.",
    seoKeywords: ["json to csv", "convert json to csv", "json to csv online", "json csv converter", "export json to csv"],
    description: "Convert JSON data to CSV (Comma-Separated Values) format. Supports JSON arrays of objects (most common format). Custom delimiter support (comma, semicolon, tab, pipe). Handles string escaping for values containing delimiters or quotes.",
    howToUse: [
      { heading: "Paste JSON data", text: "Type or paste JSON data (array of objects format works best)." },
      { heading: "Choose delimiter", text: "Select delimiter (comma, semicolon, tab, pipe)." },
      { heading: "Convert", text: "Click Convert. The CSV output appears with headers in the first row." },
      { heading: "Copy or download", text: "Copy the CSV or download as a .csv file." },
    ],
    useCases: [
      { title: "Data export", text: "Export JSON data from APIs or databases to CSV for Excel analysis." },
      { title: "Reporting", text: "Convert JSON data to CSV for business reports and spreadsheets." },
      { title: "Interoperability", text: "Convert JSON to CSV for systems that only accept CSV input." },
    ],
    faq: [
      { q: "What JSON format is supported?", a: "Array of objects (e.g., [{'name': 'Alice', 'age': 25}]) works best. The tool extracts all unique keys as CSV headers." },
      { q: "Does it handle nested objects?", a: "Nested objects are converted to '[object Object]' by default. Flatten nested objects before conversion for better results." },
      { q: "How are special characters handled?", a: "Values containing delimiters or quotes are wrapped in double quotes with internal quotes escaped (CSV standard)." },
    
      { q: "Does converting JSON to CSV upload my data?", a: "No. The conversion is client-side, so the data remains on your device." },],
    relatedTools: ["csv-to-json", "json-formatter"],
  },

  // ==================== More Time Tools ====================
  "days-to-hours": {
    title: "Days to Hours Converter",
    desc: "Convert days to hours",
    icon: "⏱️",
    category: CATEGORIES.utility,
    seoTitle: "Days to Hours Converter Free — Online Tool",
    seoDesc: "Free days to hours converter online. Convert days to hours. Simple and fast. 100% browser-based.",
    seoKeywords: ["days to hours", "convert days to hours", "days to hours calculator", "time conversion"],
    description: "Convert days to hours. Simple multiplication: 1 day = 24 hours. Useful for converting time durations, project planning, and scheduling.",
    howToUse: [
      { heading: "Enter days", text: "Type or paste day values (one per line)." },
      { heading: "Convert", text: "Click Convert. Results appear in hours." },
    ],
    useCases: [
      { title: "Project planning", text: "Convert project duration from days to hours for detailed scheduling." },
      { title: "Work tracking", text: "Convert work days to hours for timesheets and billing." },
      { title: "Event planning", text: "Convert days to hours for detailed event schedules." },
    ],
    faq: [
      { q: "How many hours in a day?", a: "There are 24 hours in a day." },
      { q: "Can I convert partial days?", a: "Yes. Decimal values are supported (e.g., 1.5 days = 36 hours)." },
    ],
    relatedTools: ["hours-to-days", "seconds-to-time"],
  },

  "hours-to-days": {
    title: "Hours to Days Converter",
    desc: "Convert hours to days",
    icon: "📅",
    category: CATEGORIES.utility,
    seoTitle: "Hours to Days Converter Free — Online Tool",
    seoDesc: "Free hours to days converter online. Convert hours to days with adjustable decimal accuracy. 100% browser-based.",
    seoKeywords: ["hours to days", "convert hours to days", "hours to days calculator", "time conversion"],
    description: "Convert hours to days. Supports decimal accuracy adjustment (0-6 decimal places). Useful for converting work hours to days, calculating project duration, and time analysis.",
    howToUse: [
      { heading: "Enter hours", text: "Type or paste hour values (one per line)." },
      { heading: "Set accuracy", text: "Choose decimal accuracy (0-6 decimal places)." },
      { heading: "Convert", text: "Click Convert. Results appear in days with specified accuracy." },
    ],
    useCases: [
      { title: "Work tracking", text: "Convert work hours to days for timesheets." },
      { title: "Project planning", text: "Convert task hours to days for project scheduling." },
      { title: "Time analysis", text: "Analyze time logs by converting hours to days." },
    ],
    faq: [
      { q: "How many hours in a day?", a: "There are 24 hours in a day." },
      { q: "What accuracy should I use?", a: "Use 0 for whole days, 2 for most cases, 6 for high precision." },
    ],
    relatedTools: ["days-to-hours", "time-between-dates"],
  },

  "time-to-seconds": {
    title: "Time to Seconds Converter",
    desc: "Convert HH:MM:SS to seconds",
    icon: "⏲",
    category: CATEGORIES.utility,
    seoTitle: "Time to Seconds Converter Free — Online Tool",
    seoDesc: "Free time to seconds converter online. Convert HH:MM:SS time format to seconds. Supports partial time formats. 100% browser-based.",
    seoKeywords: ["time to seconds", "hh:mm:ss to seconds", "convert time to seconds", "time format converter"],
    description: "Convert time in HH:MM:SS format to total seconds. Supports partial formats (MM:SS or just seconds). Useful for video editing, audio processing, and time calculations.",
    howToUse: [
      { heading: "Enter time", text: "Type or paste time values in HH:MM:SS format (one per line)." },
      { heading: "Convert", text: "Click Convert. Results appear in total seconds." },
    ],
    useCases: [
      { title: "Video editing", text: "Convert timecodes to seconds for video editing software." },
      { title: "Audio processing", text: "Convert audio timestamps to seconds for processing." },
      { title: "Data analysis", text: "Convert time values to seconds for calculations." },
    ],
    faq: [
      { q: "What formats are supported?", a: "HH:MM:SS, MM:SS, or just seconds. The tool auto-detects the format." },
      { q: "Does it handle milliseconds?", a: "This tool expects whole seconds. For milliseconds, multiply by 1000 or use a dedicated tool." },
    ],
    relatedTools: ["seconds-to-time", "unix-to-date"],
  },

  "truncate-time": {
    title: "Truncate Clock Time",
    desc: "Truncate time to hours only or hours+minutes",
    icon: "⏳",
    category: CATEGORIES.utility,
    seoTitle: "Truncate Clock Time Free — Online Tool",
    seoDesc: "Free truncate clock time online. Truncate time to hours only or hours+minutes. Options for zero-padding and showing zero values. 100% browser-based.",
    seoKeywords: ["truncate time", "truncate clock time", "keep hours only", "remove minutes seconds", "time truncation"],
    description: "Truncate clock time to hours only or hours+minutes. Useful for rounding down time values, simplifying time displays, and data normalization. Options for zero-padding and showing/hiding zero values.",
    howToUse: [
      { heading: "Enter time", text: "Type or paste time values in HH:MM:SS format (one per line)." },
      { heading: "Choose options", text: "Enable 'Keep hours only' to remove minutes and seconds. Enable other options as needed." },
      { heading: "Truncate", text: "Click Truncate. Results appear with truncated time." },
    ],
    useCases: [
      { title: "Time rounding", text: "Round down time values to nearest hour or nearest 15 minutes." },
      { title: "Data simplification", text: "Simplify time data by removing seconds or minutes." },
      { title: "Display formatting", text: "Format time values for display by truncating unnecessary precision." },
    ],
    faq: [
      { q: "What does 'truncate' mean?", a: "Truncation removes the smaller time units. For example, 14:35:20 becomes 14:35 (or 14 if hours-only mode)." },
      { q: "Does it round or truncate?", a: "It truncates (rounds down). 14:59:59 becomes 14:59 (or 14), not 15:00." },
    ],
    relatedTools: ["seconds-to-time", "time-to-seconds"],
  },

  "time-to-decimal": {
    title: "Time to Decimal Converter",
    desc: "Convert HH:MM:SS to decimal hours",
    icon: "⏴",
    category: CATEGORIES.utility,
    seoTitle: "Time to Decimal Converter Free — Online Tool",
    seoDesc: "Free time to decimal converter online. Convert HH:MM:SS time format to decimal hours. Adjustable decimal places. 100% browser-based.",
    seoKeywords: ["time to decimal", "hh:mm:ss to decimal", "convert time to decimal", "time format converter", "decimal hours"],
    description: "Convert time in HH:MM:SS format to decimal hours. Supports adjustable decimal places (0-4). Useful for payroll, time tracking, and data analysis where decimal format is required.",
    howToUse: [
      { heading: "Enter time", text: "Type or paste time values in HH:MM:SS format (one per line)." },
      { heading: "Set decimal places", text: "Choose decimal accuracy (0-4 decimal places)." },
      { heading: "Convert", text: "Click Convert. Results appear in decimal hours." },
    ],
    useCases: [
      { title: "Payroll", text: "Convert time logs to decimal hours for payroll systems." },
      { title: "Time tracking", text: "Convert tracked time to decimal format for reporting." },
      { title: "Data analysis", text: "Convert time values to decimal for calculations and analysis." },
    ],
    faq: [
      { q: "What is decimal hours?", a: "Decimal hours express time as a decimal fraction of an hour. For example, 1:30 = 1.5 hours, 0:45 = 0.75 hours." },
      { q: "How many decimal places should I use?", a: "Use 2 for most cases (1.50 hours). Use 0 for whole hours only." },
    ],
    relatedTools: ["seconds-to-time", "days-to-hours"],
  },

  // ==================== More List Tools ====================
  "duplicate-lines": {
    title: "Duplicate Lines",
    desc: "Duplicate lines in text N times",
    icon: "📋",
    category: CATEGORIES.text,
    seoTitle: "Duplicate Lines Free — Online Text Tool",
    seoDesc: "Free duplicate lines online tool. Duplicate lines in text N times. Concatenate or interleave mode. Reverse option. 100% browser-based.",
    seoKeywords: ["duplicate lines", "repeat lines", "duplicate text lines", "repeat text lines", "line duplication"],
    description: "Duplicate lines in text N times. Supports two modes: concatenate (Original + Copy + Copy) or interleave (Original, Copy, Original, Copy). Option to reverse copies. Useful for creating repeated content, test data, and text patterns.",
    howToUse: [
      { heading: "Paste your text", text: "Type or paste text with multiple lines." },
      { heading: "Set number of copies", text: "Enter how many times to duplicate (2 = original + 1 copy)." },
      { heading: "Choose mode", text: "Select 'Concatenate' to append copies, or 'Interleave' to alternate." },
      { heading: "Duplicate", text: "Click Duplicate. The duplicated text appears in output." },
    ],
    useCases: [
      { title: "Test data generation", text: "Create repeated test data for software testing." },
      { title: "Content creation", text: "Create repeated patterns for text art or formatting." },
      { title: "Data expansion", text: "Expand small datasets by duplicating entries." },
    ],
    faq: [
      { q: "What is 'Concatenate' mode?", a: "Concatenate mode puts all copies together: Original + Copy + Copy + ..." },
      { q: "What is 'Interleave' mode?", a: "Interleave mode alternates: Original, Copy, Original, Copy, ..." },
      { q: "Can I reverse the copies?", a: "Yes. Enable 'Reverse copies' to reverse the order of duplicated lines." },
    ],
    relatedTools: ["shuffle-lines", "string-repeat"],
  },

  "find-popular": {
    title: "Find Most Popular Items",
    desc: "Count and rank items in a list",
    icon: "📊",
    category: CATEGORIES.text,
    seoTitle: "Find Most Popular Items Free — Online Text Tool",
    seoDesc: "Free find most popular items online tool. Count and rank items in a list. Sort by count or alphabetically. Multiple display formats. 100% browser-based.",
    seoKeywords: ["find most popular", "count items", "item frequency", "list statistics", "word frequency counter"],
    description: "Count and rank items in a list. Supports multiple separators (newline, comma, space, semicolon). Sort by count (most popular first) or alphabetically. Display formats: count only, with percentage, or with total. Case-insensitive option available.",
    howToUse: [
      { heading: "Paste your list", text: "Type or paste a list of items (one per line, or separated by comma/space)." },
      { heading: "Choose separator", text: "Select the separator used in your list (newline, comma, space, semicolon)." },
      { heading: "Choose sort and display", text: "Select sort method (by count or alphabetical) and display format (count, percentage, or total)." },
      { heading: "Analyze", text: "Click Analyze. The ranked list appears in output." },
    ],
    useCases: [
      { title: "Survey analysis", text: "Count responses in survey data to find most common answers." },
      { title: "Log analysis", text: "Count error messages or events in log files." },
      { title: "Shopping list analysis", text: "Count items in a shopping list to find most frequently bought items." },
    ],
    faq: [
      { q: "What is 'Display Format'?", a: "Count: 'Alice: 5'. Percentage: 'Alice: 5 (50%)'. Total: 'Alice: 5 (5/10)'." },
      { q: "Does case matter?", a: "By default, case is ignored ('Alice' = 'alice'). Disable 'Ignore case' to treat them as different." },
      { q: "Can I count words in a paragraph?", a: "Yes. Use 'Space' as separator to count individual words." },
    ],
    relatedTools: ["unique-lines", "sort-lines", "shuffle-lines"],
  },

  "reverse-lines": {
    title: "Reverse Lines",
    desc: "Reverse the order of lines in text",
    icon: "🔃",
    category: CATEGORIES.text,
    seoTitle: "Reverse Lines Free — Online Text Tool",
    seoDesc: "Free reverse lines online tool. Reverse the order of lines in text. Preserve or remove empty lines. 100% browser-based.",
    seoKeywords: ["reverse lines", "reverse text order", "reverse line order", "invert lines", "reverse list order"],
    description: "Reverse the order of lines in text. Useful for reversing lists, inverting order of items, and processing data in reverse. Optionally preserve or remove empty lines.",
    howToUse: [
      { heading: "Paste your text", text: "Type or paste text with multiple lines." },
      { heading: "Choose options", text: "Enable 'Preserve empty lines' to keep blank lines in the reversed output." },
      { heading: "Reverse", text: "Click Reverse. The lines are reversed in order." },
      { heading: "Copy result", text: "Copy the reversed text or download as a file." },
    ],
    useCases: [
      { title: "List inversion", text: "Reverse the order of items in a list (e.g., highest to lowest)." },
      { title: "Data processing", text: "Process data in reverse order for analysis." },
      { title: "Text transformation", text: "Reverse paragraphs or stanzas in poetry." },
    ],
    faq: [
      { q: "Does it reverse the text within each line?", a: "No. It reverses the ORDER of lines, not the text within each line. Use 'Reverse Text' tool for that." },
      { q: "Can I reverse part of a list?", a: "Yes. Select the lines you want to reverse and paste them separately." },
    ],
    relatedTools: ["shuffle-lines", "sort-lines", "rotate-lines"],
  },

  "rotate-lines": {
    title: "Rotate Lines",
    desc: "Rotate lines in text (move first N lines to end)",
    icon: "🔄",
    category: CATEGORIES.text,
    seoTitle: "Rotate Lines Free — Online Text Tool",
    seoDesc: "Free rotate lines online tool. Rotate lines in text (move first N lines to end). Preserve or remove empty lines. 100% browser-based.",
    seoKeywords: ["rotate lines", "circular shift lines", "move lines to end", "line rotation", "cyclic permutation"],
    description: "Rotate lines in text (cyclic permutation). Move the first N lines to the end of the text. Useful for rotating lists, cycling through items, and creating circular references.",
    howToUse: [
      { heading: "Paste your text", text: "Type or paste text with multiple lines." },
      { heading: "Set rotate positions", text: "Enter how many lines to move from beginning to end." },
      { heading: "Choose options", text: "Enable 'Preserve empty lines' to keep blank lines." },
      { heading: "Rotate", text: "Click Rotate. The lines are rotated." },
    ],
    useCases: [
      { title: "List cycling", text: "Cycle through items in a list (e.g., rotate shift schedule)." },
      { title: "Text transformation", text: "Create circular references in text." },
      { title: "Data rotation", text: "Rotate data rows for analysis or presentation." },
    ],
    faq: [
      { q: "What does 'rotate by 1' mean?", a: "'abc' with rotate=1 becomes 'bca' (first line moves to end)." },
      { q: "Can I rotate by more than 1?", a: "Yes. Rotate by any number up to the total number of lines." },
    ],
    relatedTools: ["reverse-lines", "shuffle-lines", "sort-lines"],
  },

  "wrap-lines": {
    title: "Wrap / Unwrap Lines",
    desc: "Wrap long lines or unwrap short lines",
    icon: "📝",
    category: CATEGORIES.text,
    seoTitle: "Wrap / Unwrap Lines Free — Online Text Tool",
    seoDesc: "Free wrap unwrap lines online tool. Wrap long lines at specified width or unwrap short lines. Custom separator support. 100% browser-based.",
    seoKeywords: ["wrap lines", "unwrap lines", "line wrapping", "text wrapping", "join lines"],
    description: "Wrap long lines at specified width or unwrap (join) short lines. Useful for formatting text, preparing email text, and processing data. Custom separator support for unwrapping.",
    howToUse: [
      { heading: "Choose mode", text: "Select 'Wrap' to break long lines, or 'Unwrap' to join lines." },
      { heading: "Set options", text: "For Wrap: set width (characters per line). For Unwrap: set separator (space, comma, etc.)." },
      { heading: "Process", text: "Click Wrap or Unwrap. The processed text appears in output." },
    ],
    useCases: [
      { title: "Email formatting", text: "Wrap text to 72 characters for plain text email." },
      { title: "Code formatting", text: "Wrap long comment lines in code." },
      { title: "Data preparation", text: "Unwrap lines to create comma-separated lists." },
    ],
    faq: [
      { q: "Where does it break long lines?", a: "It tries to break at the separator (space by default). If not found near the wrap width, it breaks at the width." },
      { q: "Can I unwrap with custom separator?", a: "Yes. Choose from space, comma, comma+space, or newline." },
    ],
    relatedTools: ["sort-lines", "shuffle-lines", "reverse-lines"],
  },

  // ==================== XML Tools ====================
  "xml-beautifier": {
    title: "XML Beautifier",
    desc: "Format and validate XML",
    icon: "📄",
    category: CATEGORIES.utility,
    seoTitle: "XML Beautifier Free — Online Tool",
    seoDesc: "Free XML beautifier online. Format and validate XML. Uses fast-xml-parser library. 100% browser-based.",
    seoKeywords: ["xml beautifier", "format xml", "xml formatter", "validate xml", "xml pretty print"],
    description: "Format and validate XML. Uses fast-xml-parser library for reliable parsing and formatting. Supports custom indentation. Essential for API development, configuration file editing, and data interchange.",
    howToUse: [
      { heading: "Paste XML", text: "Type or paste XML data." },
      { heading: "Format", text: "Click Format. The formatted XML appears in output." },
      { heading: "Copy or download", text: "Copy the formatted XML or download as a .xml file." },
    ],
    useCases: [
      { title: "API development", text: "Format XML responses from APIs for debugging." },
      { title: "Configuration files", text: "Format XML config files (pom.xml, web.xml, etc.)." },
      { title: "Data interchange", text: "Format XML data for human-readable display." },
    ],
    faq: [
      { q: "What library is used?", a: "This tool uses fast-xml-parser, a fast and reliable XML parser for JavaScript." },
      { q: "Does it validate XML?", a: "Yes. Invalid XML is detected and error messages show line and column numbers." },
    
      { q: "Is it safe to paste a config file with credentials?", a: "Yes. Formatting runs in your browser, so the file contents are never uploaded." },],
    relatedTools: ["xml-validator", "json-formatter"],
  },

  "xml-validator": {
    title: "XML Validator",
    desc: "Validate XML format",
    icon: "✓",
    category: CATEGORIES.utility,
    seoTitle: "XML Validator Free — Online Tool",
    seoDesc: "Free XML validator online. Validate XML format and show line/column of errors. Uses fast-xml-parser. 100% browser-based.",
    seoKeywords: ["xml validator", "validate xml", "xml validation", "check xml format", "xml syntax checker"],
    description: "Validate XML format and show line/column of errors. Uses fast-xml-parser library. Essential for API development, configuration file validation, and data interchange.",
    howToUse: [
      { heading: "Paste XML", text: "Type or paste XML data." },
      { heading: "Validate", text: "Click Validate. Valid XML shows success message. Invalid XML shows error with line/column." },
    ],
    useCases: [
      { title: "API development", text: "Validate XML requests and responses." },
      { title: "Configuration files", text: "Validate XML config files before deployment." },
      { title: "Data validation", text: "Validate XML data files for import/export." },
    ],
    faq: [
      { q: "What is validated?", a: "XML syntax: tags, attributes, nesting, special characters, etc." },
      { q: "Does it validate against XSD?", a: "No. This tool validates XML syntax, not schema validation (XSD/DTD)." },
    
      { q: "Does validating XML upload my file?", a: "No. Validation is done locally in your browser." },],
    relatedTools: ["xml-beautifier", "json-validator"],
  },

  // ==================== More JSON Tools ====================
  "escape-json": {
    title: "Escape JSON",
    desc: "Escape special characters in JSON strings",
    icon: "🔤",
    category: CATEGORIES.dev,
    seoTitle: "Escape JSON Free — Online Tool",
    seoDesc: "Free escape JSON online tool. Escape special characters in JSON strings. Handle backslashes, quotes, newlines. 100% browser-based.",
    seoKeywords: ["escape json", "escape json string", "json escape characters", "escape quotes json", "json string escaping"],
    description: "Escape special characters in JSON strings. Handles backslashes, quotes, newlines, carriage returns, and tabs. Useful for embedding strings in JSON, preparing data for APIs, and string manipulation.",
    howToUse: [
      { heading: "Enter text", text: "Type or paste text with special characters." },
      { heading: "Escape", text: "Click Escape. The escaped string appears in output." },
      { heading: "Copy", text: "Copy the escaped string for use in JSON." },
    ],
    useCases: [
      { title: "API development", text: "Escape strings before embedding in JSON requests." },
      { title: "Data preparation", text: "Escape special characters in data for JSON export." },
      { title: "String manipulation", text: "Escape strings for use in JavaScript/TypeScript." },
    ],
    faq: [
      { q: "What characters are escaped?", a: "Backslash (\\\\), quotes (\\\"), newline (\\n), carriage return (\\r), tab (\\t)." },
      { q: "When do I need to escape?", a: "When embedding strings in JSON that contain these special characters." },
    
      { q: "Is my JSON uploaded when escaping?", a: "No. The escaping is done client-side, so your data stays in the browser tab." },],
    relatedTools: ["json-formatter", "stringify-json"],
  },

  // ==================== More CSV Tools ====================
  "csv-to-xml": {
    title: "CSV to XML Converter",
    desc: "Convert CSV data to XML format",
    icon: "📊",
    category: CATEGORIES.converter,
    seoTitle: "CSV to XML Converter Free — Online Tool",
    seoDesc: "Free CSV to XML converter online. Convert CSV data to XML format. Custom root and item element names. 100% browser-based.",
    seoKeywords: ["csv to xml", "convert csv to xml", "csv to xml online", "csv xml converter", "export csv to xml"],
    description: "Convert CSV (Comma-Separated Values) data to XML format. Supports custom root element name and item element name. Useful for data interchange, API integration, and legacy system support.",
    howToUse: [
      { heading: "Paste CSV data", text: "Type or paste CSV data with headers in the first row." },
      { heading: "Set element names", text: "Enter root element name (e.g., 'data') and item element name (e.g., 'item')." },
      { heading: "Convert", text: "Click Convert. The XML output appears." },
      { heading: "Copy or download", text: "Copy the XML or download as a .xml file." },
    ],
    useCases: [
      { title: "API integration", text: "Convert CSV data to XML for APIs that accept XML." },
      { title: "Data interchange", text: "Convert CSV to XML for systems that require XML format." },
      { title: "Legacy system support", text: "Convert modern CSV exports to XML for legacy systems." },
    ],
    faq: [
      { q: "What XML structure is generated?", a: "Root element contains item elements. Each item contains elements named after CSV headers." },
      { q: "Can I customize the XML structure?", a: "You can customize the root and item element names. For more complex structures, post-process the XML." },
    
      { q: "Where does my CSV go when converted?", a: "Nowhere — the conversion is done in your browser and nothing is uploaded." },],
    relatedTools: ["xml-beautifier", "json-to-xml"],
  },

  // ==================== More List Tools ====================
  "truncate-lines": {
    title: "Truncate Lines",
    desc: "Keep or remove first N lines",
    icon: "✂️",
    category: CATEGORIES.text,
    seoTitle: "Truncate Lines Free — Online Text Tool",
    seoDesc: "Free truncate lines online tool. Keep or remove first N lines. Preserve or remove empty lines. 100% browser-based.",
    seoKeywords: ["truncate lines", "keep first n lines", "remove first n lines", "line truncation", "text truncation"],
    description: "Truncate lines in text. Keep first N lines or remove first N lines. Useful for extracting headers, removing introductions, and processing text in batches. Optionally preserve or remove empty lines.",
    howToUse: [
      { heading: "Paste your text", text: "Type or paste text with multiple lines." },
      { heading: "Choose mode", text: "Select 'Keep first N lines' or 'Remove first N lines'." },
      { heading: "Set number of lines", text: "Enter how many lines to keep or remove." },
      { heading: "Truncate", text: "Click Truncate. The truncated text appears in output." },
    ],
    useCases: [
      { title: "Extract headers", text: "Keep first line of CSV/text files as headers." },
      { title: "Remove introductions", text: "Remove first N lines (introduction) from text." },
      { title: "Process in batches", text: "Extract first N lines for batch processing." },
    ],
    faq: [
      { q: "What does 'Keep first N lines' mean?", a: "Only the first N lines are kept. The rest are removed." },
      { q: "What does 'Remove first N lines' mean?", a: "The first N lines are removed. The rest are kept." },
    ],
    relatedTools: ["wrap-lines", "reverse-lines", "sort-lines"],
  },

  "unwrap-lines": {
    title: "Unwrap Lines",
    desc: "Join lines with separator",
    icon: "📝",
    category: CATEGORIES.text,
    seoTitle: "Unwrap Lines Free — Online Text Tool",
    seoDesc: "Free unwrap lines online tool. Join lines with separator (space, comma, etc.). Alias for wrap tool in unwrap mode. 100% browser-based.",
    seoKeywords: ["unwrap lines", "join lines", "concatenate lines", "merge lines", "combine lines"],
    description: "Unwrap (join) lines in text. Supports multiple separators (space, comma, comma+space, newline). Useful for creating comma-separated lists, merging short lines, and preparing data for processing.",
    howToUse: [
      { heading: "Paste your text", text: "Type or paste text with multiple lines." },
      { heading: "Choose separator", text: "Select separator (space, comma, comma+space, newline)." },
      { heading: "Unwrap", text: "Click Unwrap. The joined text appears in output." },
    ],
    useCases: [
      { title: "Create lists", text: "Join lines to create comma-separated lists." },
      { title: "Merge short lines", text: "Merge short lines into paragraphs." },
      { title: "Prepare data", text: "Join lines for processing as a single string." },
    ],
    faq: [
      { q: "What separator should I use?", a: "Use space for sentences, comma for lists, newline for preserving line breaks." },
      { q: "Is this the same as 'Wrap Lines' tool?", a: "No. 'Wrap Lines' breaks long lines. 'Unwrap Lines' joins short lines. They are opposite operations." },
    ],
    relatedTools: ["wrap-lines", "duplicate-lines", "sort-lines"],
  },

  // ==================== More CSV Tools ====================
  "csv-to-yaml": {
    title: "CSV to YAML Converter",
    desc: "Convert CSV data to YAML format",
    icon: "📋",
    category: CATEGORIES.converter,
    seoTitle: "CSV to YAML Converter Free — Online Tool",
    seoDesc: "Free CSV to YAML converter online. Convert CSV data to YAML format. Custom indent size. 100% browser-based.",
    seoKeywords: ["csv to yaml", "convert csv to yaml", "csv to yaml online", "csv yaml converter", "export csv to yaml"],
    description: "Convert CSV (Comma-Separated Values) data to YAML format. Supports custom indent size. Useful for configuration files, data serialization, and Kubernetes manifests.",
    howToUse: [
      { heading: "Paste CSV data", text: "Type or paste CSV data with headers in the first row." },
      { heading: "Set indent size", text: "Choose indent size (2 or 4 spaces)." },
      { heading: "Convert", text: "Click Convert. The YAML output appears." },
      { heading: "Copy or download", text: "Copy the YAML or download as a .yaml file." },
    ],
    useCases: [
      { title: "Configuration files", text: "Convert CSV data to YAML for config files (Kubernetes, Docker Compose, etc.)." },
      { title: "Data serialization", text: "Convert CSV data to YAML for data serialization." },
      { title: "API integration", text: "Convert CSV data to YAML for APIs that accept YAML." },
    ],
    faq: [
      { q: "What YAML structure is generated?", a: "Array of objects. Each object represents a row, with keys from CSV headers." },
      { q: "Can I customize the YAML structure?", a: "The generated YAML follows standard YAML array-of-objects format. For custom structures, post-process the YAML." },
    
      { q: "Is my CSV uploaded?", a: "No. The conversion happens locally in the browser." },],
    relatedTools: ["json-formatter", "csv-to-json"],
  },

  "tsv-to-json": {
    title: "TSV to JSON Converter",
    desc: "Convert TSV (Tab-Separated Values) to JSON",
    icon: "📌",
    category: CATEGORIES.converter,
    seoTitle: "TSV to JSON Converter Free — Online Tool",
    seoDesc: "Free TSV to JSON converter online. Convert TSV (Tab-Separated Values) to JSON format. 100% browser-based.",
    seoKeywords: ["tsv to json", "convert tsv to json", "tsv to json online", "tab separated to json"],
    description: "Convert TSV (Tab-Separated Values) data to JSON format. TSV is similar to CSV but uses tab as separator. Useful for data exported from spreadsheets as TSV.",
    howToUse: [
      { heading: "Paste TSV data", text: "Type or paste TSV data with headers in the first row." },
      { heading: "Choose format", text: "Select 'Objects' (array of objects) or 'Arrays' (array of arrays)." },
      { heading: "Convert", text: "Click Convert. The JSON output appears." },
      { heading: "Copy or download", text: "Copy the JSON or download as a .json file." },
    ],
    useCases: [
      { title: "Data import", text: "Convert TSV data from spreadsheets to JSON for web applications." },
      { title: "API integration", text: "Convert TSV data to JSON for APIs." },
      { title: "Data transformation", text: "Convert TSV to JSON for modern data processing pipelines." },
    ],
    faq: [
      { q: "What is TSV?", a: "TSV (Tab-Separated Values) is similar to CSV but uses tab character as separator. It's often used when data contains commas." },
      { q: "How is it different from CSV to JSON?", a: "This tool expects tab as separator instead of comma. The conversion logic is otherwise similar." },
    
      { q: "Are my spreadsheet rows sent to a server?", a: "No. The parsing runs in your browser, so the rows stay on your machine." },],
    relatedTools: ["csv-to-json", "json-to-csv"],
  },

  "transpose-csv": {
    title: "Transpose CSV",
    desc: "Swap rows and columns in CSV data",
    icon: "🔄",
    category: CATEGORIES.converter,
    seoTitle: "Transpose CSV Free — Online Tool",
    seoDesc: "Free transpose CSV online tool. Swap rows and columns in CSV data. Supports custom delimiter. 100% browser-based.",
    seoKeywords: ["transpose csv", "swap rows columns csv", "rotate csv", "csv transpose online"],
    description: "Transpose CSV data (swap rows and columns). Useful for reformatting data, pivoting tables, and preparing data for different analysis tools. Supports custom delimiter.",
    howToUse: [
      { heading: "Paste CSV data", text: "Type or paste CSV data." },
      { heading: "Set delimiter", text: "Select delimiter (comma, semicolon, tab, pipe)." },
      { heading: "Transpose", text: "Click Transpose. The transposed CSV appears." },
      { heading: "Copy or download", text: "Copy the CSV or download as a .csv file." },
    ],
    useCases: [
      { title: "Data reformatting", text: "Swap rows and columns for better data layout." },
      { title: "Pivoting tables", text: "Transpose data for pivot table analysis." },
      { title: "Data preparation", text: "Reformat data for different analysis tools." },
    ],
    faq: [
      { q: "What does 'transpose' mean?", a: "Transpose swaps rows and columns. Row 1 becomes Column 1, Column 1 becomes Row 1, etc." },
      { q: "Does it handle headers?", a: "Yes. Headers are also transposed. The first column of the transposed data will be the original headers." },
    
      { q: "Does transposing a CSV upload it?", a: "No. The transpose happens client-side and the data is never transmitted." },],
    relatedTools: ["csv-to-json", "sort-lines"],
  },

  // ==================== More JSON Tools ====================
  "json-to-xml": {
    title: "JSON to XML Converter",
    desc: "Convert JSON data to XML format",
    icon: "📍",
    category: CATEGORIES.converter,
    seoTitle: "JSON to XML Converter Free — Online Tool",
    seoDesc: "Free JSON to XML converter online. Convert JSON data to XML format. Custom root and item element names. 100% browser-based.",
    seoKeywords: ["json to xml", "convert json to xml", "json to xml online", "json xml converter", "export json to xml"],
    description: "Convert JSON data to XML format. Supports custom root element name and item element name. Useful for data interchange, API integration, and legacy system support.",
    howToUse: [
      { heading: "Paste JSON data", text: "Type or paste JSON data (array of objects format works best)." },
      { heading: "Set element names", text: "Enter root element name (e.g., 'data') and item element name (e.g., 'item')." },
      { heading: "Convert", text: "Click Convert. The XML output appears." },
      { heading: "Copy or download", text: "Copy the XML or download as a .xml file." },
    ],
    useCases: [
      { title: "API integration", text: "Convert JSON data to XML for APIs that accept XML." },
      { title: "Data interchange", text: "Convert JSON to XML for systems that require XML format." },
      { title: "Legacy system support", text: "Convert modern JSON data to XML for legacy systems." },
    ],
    faq: [
      { q: "What XML structure is generated?", a: "Root element contains item elements. Each item contains elements named after JSON keys." },
      { q: "Can I convert nested JSON?", a: "Nested objects are converted to nested XML elements. Arrays are converted to repeated elements." },
    
      { q: "Is my JSON uploaded during conversion?", a: "No. The conversion runs in your browser and nothing is sent to a server." },],
    relatedTools: ["xml-beautifier", "csv-to-xml"],
  },

  "sort-json": {
    title: "Sort JSON Keys",
    desc: "Sort keys in JSON objects alphabetically",
    icon: "🔃",
    category: CATEGORIES.dev,
    seoTitle: "Sort JSON Keys Free — Online Tool",
    seoDesc: "Free sort JSON keys online tool. Sort keys in JSON objects alphabetically. Recursive option. 100% browser-based.",
    seoKeywords: ["sort json keys", "alphabetize json keys", "sort json properties", "json key sorter"],
    description: "Sort keys in JSON objects alphabetically. Supports recursive sorting (sort nested objects too). Useful for normalizing JSON, comparing JSON files, and improving readability.",
    howToUse: [
      { heading: "Paste JSON", text: "Type or paste JSON data." },
      { heading: "Choose options", text: "Enable 'Recursive' to sort nested objects too." },
      { heading: "Sort Keys", text: "Click Sort Keys. The sorted JSON appears." },
      { heading: "Copy or download", text: "Copy the JSON or download as a .json file." },
    ],
    useCases: [
      { title: "Normalize JSON", text: "Sort keys to normalize JSON for comparison." },
      { title: "Improve readability", text: "Sort keys alphabetically for easier reading." },
      { title: "Prepare for diff", text: "Sort keys before comparing JSON files with diff tools." },
    ],
    faq: [
      { q: "What does 'Recursive' mean?", a: "Recursive mode sorts keys in nested objects too. Without it, only top-level keys are sorted." },
      { q: "Does it preserve array order?", a: "Yes. Array order is preserved. Only object keys are sorted." },
    
      { q: "Does sorting send my JSON anywhere?", a: "No. The reordering happens in your browser and nothing is uploaded." },],
    relatedTools: ["json-formatter", "json-validator"],
  },

  "stringify-json": {
    title: "Stringify JSON",
    desc: "Convert JavaScript objects to JSON string",
    icon: "🔤",
    category: CATEGORIES.dev,
    seoTitle: "Stringify JSON Free — Online Tool",
    seoDesc: "Free stringify JSON online tool. Convert JavaScript objects to JSON string. Supports custom indent. 100% browser-based.",
    seoKeywords: ["stringify json", "js object to json", "javascript to json", "json stringify online"],
    description: "Convert JavaScript objects to JSON string. Supports custom indent size. Useful for preparing data for APIs, localStorage, and data export. Handles JavaScript-specific syntax (quotes, functions, etc.) are removed.",
    howToUse: [
      { heading: "Enter JavaScript object", text: "Type or paste a JavaScript object (e.g., {name: 'Alice', age: 25})." },
      { heading: "Set indent", text: "Choose indent size (2 or 4 spaces, or tab)." },
      { heading: "Stringify", text: "Click Stringify. The JSON string appears." },
      { heading: "Copy", text: "Copy the JSON string for use in code." },
    ],
    useCases: [
      { title: "API requests", text: "Convert JS objects to JSON for API requests." },
      { title: "localStorage", text: "Convert data to JSON for storing in localStorage." },
      { title: "Data export", text: "Convert JS data to JSON for export." },
    ],
    faq: [
      { q: "What input format is supported?", a: "Valid JavaScript object syntax. Keys can be unquoted (JS style) or quoted (JSON style)." },
      { q: "Does it handle functions or undefined?", a: "Functions and undefined values are removed (replaced with null). This matches JSON.stringify() behavior." },
    
      { q: "Is my input uploaded?", a: "No. Stringifying runs locally in the browser, so your data is never transmitted." },],
    relatedTools: ["json-formatter", "escape-json"],
  },

  // ==================== CSV Tools (Batch 4) ====================
  "find-incomplete-csv": {
    title: "Find Incomplete CSV Records",
    desc: "Find rows with missing columns or empty values in CSV",
    icon: "🔍",
    category: CATEGORIES.dev,
    seoTitle: "Find Incomplete CSV Records Free — Online Tool",
    seoDesc: "Free find incomplete CSV records online tool. Find rows with missing columns or empty values. Supports custom separator and empty check. 100% browser-based.",
    seoKeywords: ["find incomplete csv", "csv missing columns", "csv empty values", "validate csv integrity"],
    description: "Find rows with missing columns or empty values in CSV data. Useful for data validation, data cleaning, and ensuring CSV integrity before import.",
    howToUse: [
      { heading: "Paste CSV data", text: "Type or paste CSV data (with header row)." },
      { heading: "Set options", text: "Choose separator, enable/disable empty value check, set issue limit." },
      { heading: "Find Issues", text: "Click Find Issues. Rows with missing columns or empty values are listed." },
      { heading: "Fix CSV", text: "Review issues and fix the CSV data accordingly." },
    ],
    useCases: [
      { title: "Data validation", text: "Check CSV data for missing columns before import." },
      { title: "Data cleaning", text: "Find and fix incomplete rows in CSV data." },
      { title: "Ensure integrity", text: "Validate CSV structure before processing." },
    ],
    faq: [
      { q: "What does 'missing columns' mean?", a: "Rows that have fewer columns than the maximum number of columns in the CSV." },
      { q: "What does 'empty values' mean?", a: "Cells that are empty (no value between separators)." },
    
      { q: "Is the CSV I check uploaded?", a: "No. The check runs in your browser, so the rows never leave your device." },],
    relatedTools: ["change-csv-separator", "csv-to-json"],
  },

  "insert-csv-column": {
    title: "Insert CSV Column",
    desc: "Insert a new column into CSV data",
    icon: "➕",
    category: CATEGORIES.dev,
    seoTitle: "Insert CSV Column Free — Online Tool",
    seoDesc: "Free insert CSV column online tool. Insert a new column into CSV data. Supports custom separator and column index. 100% browser-based.",
    seoKeywords: ["insert csv column", "add csv column", "csv insert column online", "modify csv structure"],
    description: "Insert a new column into CSV data at a specified index. Header row gets column name, data rows get default value. Useful for adding new fields, data transformation, and CSV restructuring.",
    howToUse: [
      { heading: "Paste CSV data", text: "Type or paste CSV data (with header row)." },
      { heading: "Set options", text: "Choose separator, column index (1-based), column name (for header), default value (for data rows)." },
      { heading: "Insert Column", text: "Click Insert Column. New column is inserted at specified index." },
      { heading: "Copy or download", text: "Copy the CSV or download as a .csv file." },
    ],
    useCases: [
      { title: "Add new fields", text: "Insert a new column for data you want to add." },
      { title: "Data transformation", text: "Restructure CSV by inserting columns at specific positions." },
      { title: "Prepare for import", text: "Add required columns before importing to database." },
    ],
    faq: [
      { q: "What is 'Column Index'?", a: "1-based index. Column 1 = first column, Column 2 = second column, etc." },
      { q: "What happens to header row?", a: "Header row gets the column name. Data rows get the default value." },
    
      { q: "Does adding a column upload my CSV?", a: "No. The edit is applied in your browser and the data stays local." },],
    relatedTools: ["change-csv-separator", "swap-csv-columns"],
  },

  "swap-csv-columns": {
    title: "Swap CSV Columns",
    desc: "Swap two columns in CSV data",
    icon: "🔄",
    category: CATEGORIES.dev,
    seoTitle: "Swap CSV Columns Free — Online Tool",
    seoDesc: "Free swap CSV columns online tool. Swap two columns in CSV data. Supports custom separator and column indexes. 100% browser-based.",
    seoKeywords: ["swap csv columns", "exchange csv columns", "reorder csv columns", "csv swap columns online"],
    description: "Swap two columns in CSV data by their 1-based indexes. Useful for reordering columns, data transformation, and preparing CSV for export.",
    howToUse: [
      { heading: "Paste CSV data", text: "Type or paste CSV data (with header row)." },
      { heading: "Set options", text: "Choose separator, column 1 index, column 2 index (both 1-based)." },
      { heading: "Swap Columns", text: "Click Swap Columns. The two columns are swapped." },
      { heading: "Copy or download", text: "Copy the CSV or download as a .csv file." },
    ],
    useCases: [
      { title: "Reorder columns", text: "Swap columns to change the order of fields." },
      { title: "Data transformation", text: "Rearrange CSV structure by swapping columns." },
      { title: "Prepare for export", text: "Reorder columns to match export requirements." },
    ],
    faq: [
      { q: "What is 'Column Index'?", a: "1-based index. Column 1 = first column, Column 2 = second column, etc." },
      { q: "What if rows have different column counts?", a: "Rows with insufficient columns are skipped (returned unchanged)." },
    
      { q: "Is my CSV sent anywhere when reordering columns?", a: "No. The reordering happens client-side." },],
    relatedTools: ["change-csv-separator", "insert-csv-column"],
  },

  // ==================== CSV Tools (Batch 5) ====================
  "csv-rows-to-columns": {
    title: "CSV Rows to Columns",
    desc: "Convert CSV rows to columns (transpose)",
    icon: "🔃",
    category: CATEGORIES.dev,
    seoTitle: "CSV Rows to Columns Free — Online Tool",
    seoDesc: "Free CSV rows to columns online tool. Convert CSV rows to columns (transpose). Supports custom separator and empty value handling. 100% browser-based.",
    seoKeywords: ["csv rows to columns", "transpose csv", "csv transpose", "convert csv rows to columns"],
    description: "Convert CSV rows to columns (transpose). Supports custom separator, empty value filling, and comment line removal. Useful for data transformation, reshaping CSV data, and preparing for analysis.",
    howToUse: [
      { heading: "Paste CSV data", text: "Type or paste CSV data." },
      { heading: "Set options", text: "Choose separator, enable/disable empty value filling, set custom filler or comment character." },
      { heading: "Convert", text: "Click Convert. Rows are converted to columns." },
      { heading: "Copy or download", text: "Copy the CSV or download as a .csv file." },
    ],
    useCases: [
      { title: "Data transformation", text: "Transpose CSV data for different analysis needs." },
      { title: "Reshape data", text: "Convert horizontal data to vertical (or vice versa)." },
      { title: "Prepare for import", text: "Reshape CSV to match import requirements." },
    ],
    faq: [
      { q: "What does 'Fill With Empty Values' mean?", a: "Add empty fields to incomplete rows to make a well-formed CSV." },
      { q: "What does 'Comment Character' do?", a: "Lines starting with this character are treated as comments and removed." },
    
      { q: "Is my CSV uploaded?", a: "No. The transformation runs in your browser — nothing leaves your device." },],
    relatedTools: ["csv-to-json", "transpose-csv"],
  },

  // ==================== List Tools (Batch 5) ====================
  "group-lines": {
    title: "Group Lines",
    desc: "Group list items into chunks",
    icon: "📊",
    category: CATEGORIES.dev,
    seoTitle: "Group Lines Free — Online Tool",
    seoDesc: "Free group lines online tool. Group list items into chunks. Supports custom separators, wrapping, and padding. 100% browser-based.",
    seoKeywords: ["group lines", "chunk list", "group list items", "split list into chunks"],
    description: "Group list items into chunks of specified size. Supports custom item separator, group separator, left/right wrapping, and padding for non-full groups. Useful for formatting data, creating batches, and restructuring lists.",
    howToUse: [
      { heading: "Paste list", text: "Type or paste a list (items separated by a character)." },
      { heading: "Set options", text: "Set item separator, group size, item separator (within group), left/right wrap, group separator." },
      { heading: "Group", text: "Click Group. Items are grouped into chunks." },
      { heading: "Copy or download", text: "Copy the result or download as a .txt file." },
    ],
    useCases: [
      { title: "Format data", text: "Group items into fixed-size chunks for display." },
      { title: "Create batches", text: "Split a list into batches for processing." },
      { title: "Restructure lists", text: "Add wrapping and separators to list items." },
    ],
    faq: [
      { q: "What is 'Item Separator'?", a: "The character that separates items in the input (e.g., comma, semicolon, space)." },
      { q: "What is 'Pad Non-Full Groups'?", a: "If enabled, the last group is padded with a padding character to make it full size." },
    ],
    relatedTools: ["string-split", "wrap-lines"],
  },

  // ==================== String Tools (Batch 5) ====================
  "text-compare": {
    title: "Text Compare",
    desc: "Compare two texts and show differences",
    icon: "🔍",
    category: CATEGORIES.dev,
    seoTitle: "Text Compare Free — Online Tool",
    seoDesc: "Free text compare online tool. Compare two texts and show differences. Supports word-level and character-level comparison. 100% browser-based.",
    seoKeywords: ["text compare", "compare two texts", "text diff", "compare text online"],
    description: "Compare two texts and show differences. Supports word-level and character-level comparison. Useful for tracking changes, reviewing edits, and identifying modifications.",
    howToUse: [
      { heading: "Paste original text", text: "Type or paste the original text." },
      { heading: "Paste modified text", text: "Type or paste the modified text." },
      { heading: "Choose mode", text: "Select word-level or character-level comparison." },
      { heading: "Compare", text: "Click Compare Texts. Differences are shown (+, -, or unchanged)." },
      { heading: "Review differences", text: "Review the differences and make changes as needed." },
    ],
    useCases: [
      { title: "Track changes", text: "Compare versions of text to see what changed." },
      { title: "Review edits", text: "Compare original and edited text to review modifications." },
      { title: "Identify modifications", text: "Find exactly what was changed between two versions." },
    ],
    faq: [
      { q: "What is 'word-level' comparison?", a: "Compares texts word by word. Good for prose and documents." },
      { q: "What is 'character-level' comparison?", a: "Compares texts character by character. Good for code and short strings." },
    
      { q: "Does comparing two texts upload them?", a: "No. The diff is computed client-side and nothing is transmitted." },],
    relatedTools: ["json-comparison", "diff"],
  },

  // ==================== Number Tools (Batch 6) ====================
  "arithmetic-sequence": {
    title: "Arithmetic Sequence Generator",
    desc: "Generate arithmetic sequence",
    icon: "🔢",
    category: CATEGORIES.dev,
    seoTitle: "Arithmetic Sequence Generator Free — Online Tool",
    seoDesc: "Free arithmetic sequence generator online tool. Generate arithmetic sequence with custom start, difference, and count. 100% browser-based.",
    seoKeywords: ["arithmetic sequence", "sequence generator", "math sequence", "generate sequence"],
    description: "Generate arithmetic sequence with custom start value, common difference, and count. Useful for math education, pattern generation, and sequence analysis.",
    howToUse: [
      { heading: "Set parameters", text: "Enter start value, common difference, and count." },
      { heading: "Generate", text: "Click Generate. The sequence is shown." },
      { heading: "Copy", text: "Copy the sequence for use in calculations or documents." },
    ],
    useCases: [
      { title: "Math education", text: "Generate sequences for teaching arithmetic progressions." },
      { title: "Pattern generation", text: "Create number patterns for testing or demonstration." },
      { title: "Sequence analysis", text: "Generate sequences for mathematical analysis." },
    ],
    faq: [
      { q: "What is an arithmetic sequence?", a: "A sequence where the difference between consecutive terms is constant (e.g., 2, 5, 8, 11... where difference = 3)." },
      { q: "Can I generate negative sequences?", a: "Yes. Set a negative start value or negative common difference." },
    ],
    relatedTools: ["random-number-generator", "sum"],
  },

  "random-number-generator": {
    title: "Random Number Generator",
    desc: "Generate random numbers in a range",
    icon: "🎲",
    category: CATEGORIES.dev,
    seoTitle: "Random Number Generator Free — Online Tool",
    seoDesc: "Free random number generator online tool. Generate random integers in a custom range. Supports unique numbers and batch generation. 100% browser-based.",
    seoKeywords: ["random number generator", "generate random numbers", "random integer", "random number online"],
    description: "Generate random numbers in a specified range. Supports batch generation, unique numbers only, and custom count. Useful for games, sampling, testing, and simulations.",
    howToUse: [
      { heading: "Set range", text: "Enter min and max values." },
      { heading: "Set count", text: "Enter how many numbers to generate." },
      { heading: "Enable unique (optional)", text: "Check 'Unique numbers only' to avoid duplicates." },
      { heading: "Generate", text: "Click Generate. Random numbers are shown." },
    ],
    useCases: [
      { title: "Games", text: "Generate random numbers for board games, dice rolls, etc." },
      { title: "Sampling", text: "Generate random samples from a population." },
      { title: "Testing", text: "Generate test data with random values." },
    ],
    faq: [
      { q: "Are the numbers truly random?", a: "They use Math.random(), which is pseudo-random. Good for most purposes but not cryptographic." },
      { q: "What does 'Unique numbers only' do?", a: "Ensures no duplicates in the generated numbers. Requires count <= (max - min + 1)." },
    ],
    relatedTools: ["random-string", "random-port-generator"],
  },

  // ==================== Utilities (Batch 6) ====================
  "password-generator": {
    title: "Password Generator",
    desc: "Generate secure passwords",
    icon: "🔐",
    category: CATEGORIES.dev,
    seoTitle: "Password Generator — Random Password & Word Passphrase Maker",
    seoDesc: "Free password generator with random-character and word passphrase modes. Cryptographically secure, runs in your browser, nothing is uploaded or stored.",
    seoKeywords: ["password generator", "secure password", "generate password", "strong password", "passphrase generator", "random passphrase", "password generator three random words", "password generator based on phrase", "memorable password generator", "random word password"],
    description: "Two modes in one generator. Random characters with full control over length and character sets, or a word passphrase built from a 260-word list — readable, typeable on a phone, and far easier to remember than a random string. Both modes use the browser's cryptographic random number generator rather than Math.random, so the output is genuinely unpredictable. Useful for passwords, API keys, and secure tokens.",
    howToUse: [
      { heading: "Pick a mode", text: "'Random characters' gives a standard high-entropy password. 'Passphrase' builds a memorable phrase from random words, with 3-12 words, separator, capitalisation and an optional trailing number." },
      { heading: "Set the parameters", text: "Characters mode: length 4-128 plus which character sets to include. Passphrase mode: word count, separator, capitalisation, optional number." },
      { heading: "Set count", text: "Enter how many passwords or passphrases to generate at once." },
      { heading: "Generate", text: "Click Generate Password. Results are shown and can be copied to the clipboard." },
    ],
    useCases: [
      { title: "Passwords you actually remember", text: "A four-word passphrase like Harbor-Lantern-Pinecone-Marble survives being recalled six months later, which a random string never does." },
      { title: "Create strong passwords", text: "Generate passwords that meet security requirements." },
      { title: "Generate API keys", text: "Create secure tokens for API authentication." },
      { title: "Batch password creation", text: "Generate multiple passwords for team members." },
    ],
    faq: [
      { q: "How do I generate a passphrase from a few random words?", a: "Switch to 'Passphrase (words)', set the number of words between 3 and 12, and choose a separator. Four to seven words is the usual range. Every word is drawn from a 260-word list with a cryptographically secure random source, so the combination is not guessable from a small number of patterns the way a hand-picked phrase would be." },
      { q: "Is a passphrase as secure as a random password?", a: "It depends on the word count, not the format. Each word from the 260-word list carries roughly 8 bits, so a 6-word passphrase is around 48 bits — weaker than a 12-character random password, but far stronger than a birthday date or a name-plus-year. Use character mode for master passwords, encryption keys and financial accounts." },
      { q: "Why did you switch from Math.random to something else?", a: "Because Math.random is not cryptographically secure: its internal state can be reconstructed from a handful of outputs, which makes every password it produces predictable to anyone who has seen a few. This generator uses crypto.getRandomValues with rejection sampling so the distribution is uniform and unpredictable." },
      { q: "How long should my password be?", a: "At least 12 characters. 16+ is recommended for critical accounts." },
      { q: "Are the passwords saved?", a: "No. Passwords are generated in your browser and not sent to any server." },
      { q: "Are the passwords you generate sent anywhere?", a: "No. They are generated locally by JavaScript in your browser and are never transmitted or logged." },
      { q: "How do I make a 12 or 16 character password?", a: "Set the Length field to 12 or 16 (anywhere from 4 to 128). We recommend at least 12, and 16+ for critical accounts. Generation is 100% local — nothing leaves your browser." },
    ],
    relatedTools: ["random-string", "bcrypt"],
  },

  "password-strength": {
    title: "Password Strength Checker",
    desc: "Check password strength and entropy",
    icon: "🛡️",
    category: CATEGORIES.generator,
    seoTitle: "Password Strength Checker Free — Online Tool",
    seoDesc: "Free password strength checker online. Estimate entropy and see what makes a password strong. 100% browser-based, private.",
    seoKeywords: [
        "password strength checker online free",
        "check password strength online free",
        "password strength test no signup free",
        "free password strength tool browser",
        "estimate password entropy online",
        "how strong is my password free",
        "password security checker online free",
        "password strength meter online free"
      ],
    description: "Estimate your password's strength from length and character variety (entropy in bits). See exactly which criteria are met and how hard the password is to crack.",
    howToUse: [
      { heading: "Type a password", text: "Enter a password to evaluate (it stays on your device)." },
      { heading: "Read the strength", text: "View the strength rating and entropy estimate." },
      { heading: "Review the checklist", text: "See which character-type criteria are satisfied." },
    ],
    useCases: [
      { title: "Audit your passwords", text: "Quickly gauge whether an existing password is weak." },
      { title: "Learn good habits", text: "See how length and variety affect crack resistance." },
      { title: "Pair with a generator", text: "Check the output of a password generator before using it." },
    ],
    faq: [
      { q: "What is a good entropy score?", a: "Aim for at least 60 bits; 80+ is very strong. Length contributes more than adding one symbol type." },
      { q: "Does this upload my password?", a: "No. Everything is computed locally in your browser and never transmitted." },
      { q: "Is this a password generator?", a: "No. It only checks strength. Use the Password Generator tool to create strong passwords." },
    ],
    relatedTools: ["password-generator", "random-string", "hash"],
  },

  // ==================== String Tools (Batch 6) ====================
  "text-replacer": {
    title: "Text Replacer",
    desc: "Find and replace text",
    icon: "🔍",
    category: CATEGORIES.dev,
    seoTitle: "Text Replacer Free — Online Tool",
    seoDesc: "Free text replacer online tool. Find and replace text in a string. Supports case-sensitive and case-insensitive modes. 100% browser-based.",
    seoKeywords: ["text replacer", "find and replace", "replace text", "text replace online"],
    description: "Find and replace text in a string. Supports case-sensitive and case-insensitive modes. Useful for text editing, data cleaning, and string manipulation.",
    howToUse: [
      { heading: "Paste text", text: "Type or paste text to process." },
      { heading: "Set search and replace", text: "Enter text to find and replacement text." },
      { heading: "Set case sensitivity", text: "Check or uncheck 'Case sensitive'." },
      { heading: "Replace", text: "Click Replace. The text is updated." },
    ],
    useCases: [
      { title: "Text editing", text: "Find and replace words in a document." },
      { title: "Data cleaning", text: "Replace incorrect values in CSV or JSON." },
      { title: "String manipulation", text: "Batch replace multiple occurrences of a substring." },
    ],
    faq: [
      { q: "Does it support regex?", a: "Not yet. Currently only supports literal string search." },
      { q: "What does 'Case sensitive' mean?", a: "If checked, 'Cat' and 'cat' are treated as different. If unchecked, they are treated as the same." },
    
      { q: "Is my text sent to a server for replacement?", a: "No. Find-and-replace runs locally in your browser." },],
    relatedTools: ["text-compare", "extract-substring"],
  },

  "morse-code": {
    title: "Morse Code Converter",
    desc: "Convert text to Morse code or Morse code to text",
    icon: "📡",
    category: CATEGORIES.dev,
    seoTitle: "Morse Code Converter Free — Online Tool",
    seoDesc: "Free Morse code converter online tool. Convert text to Morse code or Morse code to text. Supports letters, numbers, and space. 100% browser-based.",
    seoKeywords: ["morse code converter", "text to morse", "morse to text", "morse code online"],
    description: "Convert text to Morse code or Morse code to text. Supports letters A-Z, numbers 0-9, and space. Useful for learning Morse code, encoding messages, and decoding Morse.",
    howToUse: [
      { heading: "Choose mode", text: "Select 'Text → Morse' or 'Morse → Text'." },
      { heading: "Enter text", text: "Type or paste text (or Morse code)." },
      { heading: "Convert", text: "Click Convert. The result is shown." },
      { heading: "Copy", text: "Copy the result for use in communications." },
    ],
    useCases: [
      { title: "Learn Morse code", text: "Practice encoding and decoding Morse code." },
      { title: "Encode messages", text: "Convert secret messages to Morse code." },
      { title: "Decode Morse", text: "Decode Morse code messages from radio or telegraph." },
    ],
    faq: [
      { q: "What characters are supported?", a: "Letters A-Z, numbers 0-9, and space." },
      { q: "How is Morse code formatted?", a: "Dots (.) and dashes (-). Characters are separated by spaces." },
    ],
    relatedTools: ["unicode", "text-translator"],
  },

  // ==================== String Tools (Batch 7) ====================
  "extract-substring": {
    title: "Extract Substring",
    desc: "Extract a substring from text by index",
    icon: "✂️",
    category: CATEGORIES.dev,
    seoTitle: "Extract Substring Free — Online Tool",
    seoDesc: "Free extract substring online tool. Extract a substring from text by start and end index. Supports partial extraction. 100% browser-based.",
    seoKeywords: ["extract substring", "substring extraction", "extract text by index", "string slice online"],
    description: "Extract a substring from text by specifying start and end index. Index starts at 0. Leave end index empty to extract to the end. Useful for text processing, data extraction, and string manipulation.",
    howToUse: [
      { heading: "Paste text", text: "Type or paste text to extract from." },
      { heading: "Set start index", text: "Enter start index (0-based)." },
      { heading: "Set end index (optional)", text: "Enter end index, or leave empty to extract to end." },
      { heading: "Extract", text: "Click Extract. The substring is shown." },
    ],
    useCases: [
      { title: "Text processing", text: "Extract specific parts from a long text." },
      { title: "Data extraction", text: "Extract substrings based on position." },
      { title: "String manipulation", text: "Get parts of a string for further processing." },
    ],
    faq: [
      { q: "What is 'Index starts at 0'?", a: "The first character is at index 0, second at index 1, etc." },
      { q: "What if I leave 'End Index' empty?", a: "The extraction continues to the end of the text." },
    ],
    relatedTools: ["text-replacer", "text-compare"],
  },

  // ==================== String Tools (Batch 7) ====================
  "hidden-character-detector": {
    title: "Hidden Character Detector",
    desc: "Detect hidden characters in text",
    icon: "🔍",
    category: CATEGORIES.dev,
    seoTitle: "Hidden Character Detector Free — Online Tool",
    seoDesc: "Free hidden character detector online tool. Detect zero-width space, BOM, and other hidden characters in text. 100% browser-based.",
    seoKeywords: ["hidden character detector", "detect hidden characters", "zero-width space", "BOM detector"],
    description: "Detect hidden characters in text, such as zero-width space (U+200B), BOM (U+FEFF), ZWNJ (U+200C), ZWJ (U+200D), WJ (U+2060). Useful for debugging text encoding issues, cleaning data, and ensuring text integrity.",
    howToUse: [
      { heading: "Paste text", text: "Type or paste text to check." },
      { heading: "Detect", text: "Click Detect. Hidden characters are reported." },
      { heading: "Review", text: "Review the report and fix the text accordingly." },
    ],
    useCases: [
      { title: "Debug text encoding", text: "Find hidden characters that cause display issues." },
      { title: "Clean data", text: "Remove hidden characters from imported data." },
      { title: "Ensure integrity", text: "Check text before processing or storage." },
    ],
    faq: [
      { q: "What are hidden characters?", a: "Characters that are invisible or have no width, such as zero-width space, BOM, etc." },
      { q: "Why do hidden characters matter?", a: "They can cause display issues, data corruption, and processing errors." },
    
      { q: "Is my text uploaded when scanning for hidden characters?", a: "No. The scan runs in your browser, which matters when you are checking text for invisible tracking characters." },],
    relatedTools: ["unicode", "text-formatter"],
  },



  // ==================== Time Tools (Batch 9) ====================
  "check-leap-years": {
    title: "Check Leap Years",
    desc: "Check if years are leap years",
    icon: "🗓️",
    category: CATEGORIES.time,
    seoTitle: "Check Leap Years Free — Online Tool",
    seoDesc: "Free leap year checker online tool. Check if a year is a leap year. Supports multiple years (one per line). 100% browser-based.",
    seoKeywords: ["leap year checker", "check leap year", "is leap year", "leap year calculator"],
    description: "Check if one or more years are leap years. A leap year is divisible by 4, but not by 100 (unless also divisible by 400). Useful for date calculations, birthday reminders, and calendar applications.",
    howToUse: [
      { heading: "Enter years", text: "Type or paste years (one per line)." },
      { heading: "Check", text: "Click Check Leap Years. Results show which years are leap years." },
      { heading: "Review", text: "Review the results and use for your calculations." },
    ],
    useCases: [
      { title: "Birthday reminders", text: "Find leap years for birthday reminders (Feb 29)." },
      { title: "Date calculations", text: "Check if a year has 366 days." },
      { title: "Calendar apps", text: "Validate leap years in calendar applications." },
    ],
    faq: [
      { q: "What is a leap year?", a: "A year with 366 days. Occurs every 4 years, except century years not divisible by 400." },
      { q: "Why 2100 is not a leap year?", a: "Century years must be divisible by 400 to be leap years. 2100 ÷ 400 = 5.25, so not a leap year." },
    ],
    relatedTools: ["time-between-dates", "unix-to-date"],
  },

  // ==================== List Tools (Batch 10) ====================

  // ==================== String Tools (Batch 11) ====================
  "string-uppercase": {
    title: "Uppercase Text",
    desc: "Convert text to uppercase",
    icon: "🔠",
    category: CATEGORIES.text,
    seoTitle: "Uppercase Text Free — Online Tool",
    seoDesc: "Free uppercase text online tool. Convert text to uppercase instantly. 100% browser-based.",
    seoKeywords: ["uppercase text", "convert to uppercase", "text to uppercase", "uppercase converter"],
    description: "Convert text to uppercase. Useful for formatting text, creating headings, and text processing.",
    howToUse: [
      { heading: "Enter text", text: "Type or paste text to convert." },
      { heading: "Convert", text: "Click Convert to Uppercase. The text is converted." },
      { heading: "Copy", text: "Copy the uppercase text for use." },
    ],
    useCases: [
      { title: "Format text", text: "Convert text to uppercase for headings." },
      { title: "Create headings", text: "Use uppercase for section headings." },
      { title: "Text processing", text: "Convert case as part of processing pipeline." },
    ],
    faq: [
      { q: "Does it handle non-ASCII characters?", a: "Yes, Unicode characters are handled correctly." },
      { q: "Is there a lowercase tool?", a: "Currently only uppercase is supported. Lowercase may be added in future." },
    ],
    relatedTools: ["case-converter", "randomize-case"],
  },

  "randomize-case": {
    title: "Randomize Case",
    desc: "Randomly change text case",
    icon: "🎲",
    category: CATEGORIES.text,
    seoTitle: "Randomize Case Free — Online Tool",
    seoDesc: "Free randomize case online tool. Randomly change text case for each character. 100% browser-based.",
    seoKeywords: ["randomize case", "random case", "mix case", "text case randomizer"],
    description: "Randomly change text case for each character. Useful for creating visual effects, testing, and fun text transformations.",
    howToUse: [
      { heading: "Enter text", text: "Type or paste text to randomize." },
      { heading: "Randomize", text: "Click Randomize Case. Each character's case is randomized." },
      { heading: "Copy", text: "Copy the randomized text for use." },
    ],
    useCases: [
      { title: "Create visual effects", text: "Randomize case for artistic text." },
      { title: "Testing", text: "Test text processing with random case." },
      { title: "Fun transformations", text: "Create fun text variations." },
    ],
    faq: [
      { q: "Is the randomization truly random?", a: "Yes, each character has 50% chance of being uppercase." },
      { q: "Can I control the randomness?", a: "No, each click generates a new random pattern." },
    ],
    relatedTools: ["string-reverse", "string-uppercase"],
  },

  "string-truncate": {
    title: "Truncate Text",
    desc: "Truncate text to specified length",
    icon: "✂️",
    category: CATEGORIES.text,
    seoTitle: "Truncate Text Free — Online Tool",
    seoDesc: "Free truncate text online tool. Truncate text to specified length. Adds '...' if truncated. 100% browser-based.",
    seoKeywords: ["truncate text", "limit text length", "shorten text", "text truncation"],
    description: "Truncate text to specified length. Adds '...' if text exceeds the length. Useful for previewing, limiting display length, and text processing.",
    howToUse: [
      { heading: "Enter text", text: "Type or paste text to truncate." },
      { heading: "Configure", text: "Set maximum length." },
      { heading: "Truncate", text: "Click Truncate. Text is truncated to specified length." },
    ],
    useCases: [
      { title: "Preview text", text: "Truncate text for preview display." },
      { title: "Limit display", text: "Truncate text to fit display width." },
      { title: "Text processing", text: "Truncate text as part of processing pipeline." },
    ],
    faq: [
      { q: "What happens to truncated text?", a: "Adds '...' to indicate truncation." },
      { q: "Can I truncate without '...'?", a: "Currently always adds '...'. May add option in future." },
    ],
    relatedTools: ["string-reverse", "randomize-case"],
  },

  // ==================== PDF Tools (external) ====================
  // ==================== P0-3 PDF Workbench (local, full-featured) ====================
  "pdf-workbench": {
    title: "PDF Workbench",
    desc: "Rearrange pages, merge, Bates-number, fill forms, sign and truly redact PDFs locally",
    icon: "🗂️",
    badge: "Studio",
    category: CATEGORIES.converter,
    seoTitle: "PDF Workbench Free — Edit, Merge, Redact & Sign PDF Online",
    seoDesc: "Free PDF workbench: reorder, rotate, delete and extract pages, merge PDFs, add Bates numbers, stamp a signature and redact text. No upload.",
    seoKeywords: [
      "pdf editor online free no upload",
      "reorder pdf pages online free",
      "merge pdf files browser local",
      "bates numbering pdf free online",
      "redact pdf text permanently free",
      "add signature to pdf online free",
      "extract pdf pages tool free",
      "rotate delete pdf pages online",
    ],
    description: "A complete local PDF workbench. Rearrange, rotate, delete or extract pages with a thumbnail grid; merge multiple documents; add sequential Bates numbers; fill interactive AcroForm fields and flatten them; stamp a signature image; and permanently redact sensitive text with post-redaction verification that no text remains. Everything runs in your browser — your PDF is never uploaded.",
    howToUse: [
      { heading: "Load a PDF", text: "Choose or drop a PDF. Page thumbnails are rendered locally so you can see every page." },
      { heading: "Pick a tool", text: "Use the tabs: Pages (reorder/rotate/delete/extract), Merge, Bates number, Sign/stamp, Form fill or Redact." },
      { heading: "Redact with confidence", text: "In the Redact tab, drag over text to mark it. The tool flattens the page and re-extracts text to prove it is gone." },
      { heading: "Download", text: "Download the current PDF at any time. No account, no watermark." },
    ],
    useCases: [
      { title: "Legal document production", text: "Apply Bates numbers and permanently redact privileged text before sharing." },
      { title: "Document assembly", text: "Reorder, rotate and merge scanned or digital pages into one clean PDF." },
      { title: "Privacy cleanup", text: "Remove names, IDs or numbers from a PDF with verified redaction instead of a black box that leaves text underneath." },
    ],
    faq: [
      { q: "Is my PDF uploaded?", a: "No. Parsing, rendering, editing and redaction all happen in your browser. Nothing leaves your device." },
      { q: "Is redaction real or just a black box?", a: "It is real. The page is flattened to an image so the underlying text objects no longer exist, then the tool re-extracts text to verify nothing survived. Redacted pages lose selectable text and get larger." },
      { q: "Does the signature have legal force?", a: "No. It is a visual image stamp, not a certified digital signature. Use a qualified e-signature service for legally binding signing." },
      { q: "Can you open password-protected PDFs?", a: "No. Remove the password first; the tool will tell you clearly rather than producing a blank result. For at-rest protection use File Toolbox, which encrypts a whole file with AES-256." },
      { q: "Can it fill PDF forms?", a: "Yes, for interactive AcroForm fields (text, checkbox, dropdown, radio). Scanned or flat PDFs have no fields to fill. Flattening writes the values into the page permanently." },
      { q: "Can it remove a PDF password?", a: "No. This workbench has no PDF encryption or decryption — it only reads documents that are already unlocked. Encrypting the file itself is available in File Toolbox." },
      { q: "What about scanned PDFs?", a: "Scanned pages have no text layer, so there is nothing to select as text — they are already images. Redaction still draws over them visually." },
    ],
    relatedTools: ["pdf-tools", "signature-maker", "pdf-workbench", "image-convert", "extract-pdf-tables", "pdf-to-markdown-converter"],
  },

  "pdf-tools": {
    description: "Merge, split and compress PDF files without uploading them anywhere. Combine several documents into one, break a document into separate files, or reduce the size of a file — all processed locally in the browser with PDF.js. The full toolset lives on the dedicated PDF subdomain, which this page links to.",
    howToUse: [{heading: "Pick the operation",text: "Choose Merge, Split or Compress from the tabs on the PDF tools page."},{heading: "Select your files",text: "Pick the PDF files you want to work with from your computer."},{heading: "Run it",text: "The page processes the files locally and hands you the result to download."}],
    useCases: [{title: "Merging documents",text: "Combine several PDFs into a single file to send or archive as one document."},{title: "Splitting a document",text: "Break a long PDF into separate files by the tool's own split options."},{title: "Reducing file size",text: "Compress a document that is too large to email or upload."}],
    faq: [{q: "Are my PDFs uploaded to a server?",a: "No. The PDF tools process files locally in your browser using PDF.js, so the documents never leave your computer."},{q: "Which operations are available?",a: "Merging multiple PDFs into one, splitting a document into separate files, and compressing a single file to reduce its size."},{q: "Is it free to use?",a: "Yes, with no registration and no watermarks on the output."}],
    title: "PDF Tools",
    desc: "Merge, split, compress, convert PDF files online",
    icon: "📄",
    badge: "New",
    category: CATEGORIES.converter,
    seoTitle: "PDF Tools Free — Online Tool",
    seoDesc: "Free pdf tools online tool. Merge, split, compress, convert PDF files online 100% browser-based, no signup required.",
    seoKeywords: ['pdf tools online free', 'free pdf tools tool', 'pdf tools no signup', 'online pdf tools browser', 'Craftisle pdf tools'],
    guideSlug: "pdf-merge",
    external: true,
    url: "https://pdf.craftisle.com",
  },

  // ==================== 2026-09-23 批次：剩余 14 个高价值纯前端缺口 ====================
  "curl-to-code": {
    title: "cURL to Code Converter",
    desc: "Convert cURL commands to code",
    icon: "🖥️",
    category: CATEGORIES.dev,
    seoTitle: "cURL to Code Converter Free — Online Tool",
    seoDesc: "Free cURL to code converter online. Turn curl commands into JavaScript, Python, PHP or Go. 100% browser-based, no upload.",
    seoKeywords: ["curl to code online free", "curl to fetch online free", "curl to python requests free", "convert curl to code online", "curl converter no signup free", "free curl to code browser", "curl to axios online free", "curl command converter free"],
    description: "Convert a cURL command into ready-to-run code for JavaScript (fetch/axios), Python (requests), PHP (cURL), and Go (net/http).",
    howToUse: [
      { heading: "Paste a cURL command", text: "Paste the curl command you copied from your browser or terminal." },
      { heading: "Pick a language", text: "Choose fetch, axios, Python, PHP, or Go." },
      { heading: "Copy the code", text: "Click Convert, then copy the generated code." },
    ],
    useCases: [
      { title: "From browser DevTools", text: "Copy a request as cURL and turn it into code instantly." },
      { title: "API integration", text: "Reproduce an API call in your language of choice." },
      { title: "Learning", text: "See how the same request looks across languages." },
    ],
    faq: [
      { q: "Which cURL options are supported?", a: "The common ones: -X, -H, -d/--data, -u, -b, -A, and --url, including multiline commands." },
      { q: "Is my command uploaded?", a: "No. Parsing and code generation happen entirely in your browser, so any tokens in the command stay local." },
      { q: "Does it handle Basic auth?", a: "Yes. A -u user:pass pair is turned into an Authorization: Basic header." },
    ],
    relatedTools: ["http-status", "json-formatter", "user-agent", "free-ai-api-finder"],
  },

  "gitignore-generator": {
    title: "Gitignore Generator",
    desc: "Generate .gitignore files",
    icon: "🚫",
    category: CATEGORIES.dev,
    seoTitle: "Gitignore Generator Free — Online Tool",
    seoDesc: "Free gitignore generator online. Build a .gitignore from templates for Node, Python, Java, macOS, IDE and more. No signup.",
    seoKeywords: ["gitignore generator online free", "generate gitignore file online", "gitignore template generator free", "node gitignore generator online", "python gitignore generator free", "gitignore no signup free", "free gitignore generator browser", "custom gitignore online free"],
    description: "Build a .gitignore by mixing ready-made templates (Node, Python, Java, Go, Rust, React/Next, macOS, Windows, Linux, IDE, Logs, Env/Secrets) plus your own custom entries, then copy or download.",
    howToUse: [
      { heading: "Select templates", text: "Click the language, OS, or IDE templates you need." },
      { heading: "Add custom rules", text: "Optionally add your own ignore patterns, one per line." },
      { heading: "Copy or download", text: "Copy the .gitignore or download it directly." },
    ],
    useCases: [
      { title: "New projects", text: "Get a sensible .gitignore without hunting for snippets." },
      { title: "Cross-platform teams", text: "Include macOS, Windows, and Linux noise in one file." },
      { title: "Secret safety", text: "Include .env patterns to avoid committing credentials." },
    ],
    faq: [
      { q: "Does it overwrite my existing .gitignore?", a: "No. It only generates text for you to copy or download; nothing is written to your repo." },
      { q: "Can I combine multiple templates?", a: "Yes. Select as many templates as you like — their rules are concatenated with comments." },
      { q: "Is the output uploaded?", a: "No. Everything is generated locally in your browser." },
    ],
    relatedTools: ["curl-to-code", "http-status", "regex"],
  },

  "http-status": {
    title: "HTTP Status Codes",
    desc: "Look up HTTP status codes",
    icon: "🌐",
    category: CATEGORIES.dev,
    seoTitle: "HTTP Status Codes List Free — Online Reference",
    seoDesc: "Free HTTP status codes reference online. Search 1xx-5xx codes with names and meanings. 100% browser-based, no signup.",
    seoKeywords: ["http status codes list online free", "http status code lookup free", "404 status code meaning free", "http status codes reference online", "http error codes list free", "status code checker online free", "http response codes free tool", "http status code search online"],
    description: "Search a reference of HTTP status codes (1xx-5xx) with their names and plain-English explanations.",
    howToUse: [
      { heading: "Search or browse", text: "Type a code, name, or meaning — or scroll the list." },
      { heading: "Read the meaning", text: "Each entry shows the code, its name, and what it means." },
    ],
    useCases: [
      { title: "Debugging APIs", text: "Quickly understand an unexpected status code." },
      { title: "Writing docs", text: "Reference correct names for API responses." },
      { title: "Interviews", text: "Brush up on the 4xx/5xx families." },
    ],
    faq: [
      { q: "How many codes are listed?", a: "The most common codes across the 1xx-5xx families, with clear explanations." },
      { q: "Is this a live API?", a: "No. It is a static reference that runs entirely in your browser." },
      { q: "What does a 418 mean?", a: "It is an April Fools' joke code (RFC 2324), still listed here for completeness." },
    ],
    relatedTools: ["user-agent", "curl-to-code", "ip-calc", "free-ai-api-finder"],
  },

  "unit-converter": {
    title: "Unit Converter",
    desc: "Convert length, mass, temperature and more",
    icon: "📏",
    category: CATEGORIES.converter,
    seoTitle: "Unit Converter Free — Online Tool",
    seoDesc: "Free unit converter online. Convert length, mass, temperature, area, volume, speed and data units. 100% browser-based.",
    seoKeywords: ["unit converter online free", "length converter online free", "temperature converter online free", "weight converter online free", "unit conversion no signup free", "free unit converter browser", "metric to imperial converter free", "online unit converter tool free"],
    description: "Convert between units of length, mass, temperature, area, volume, speed, and digital data with instant, precise results.",
    howToUse: [
      { heading: "Pick a category", text: "Choose length, mass, temperature, area, volume, speed, or data." },
      { heading: "Enter a value", text: "Type the value and choose the from/to units." },
      { heading: "Read the result", text: "The converted value appears instantly; swap units in one click." },
    ],
    useCases: [
      { title: "Cooking and travel", text: "Convert metric and imperial units on the fly." },
      { title: "Engineering", text: "Switch between SI and US customary units." },
      { title: "File sizes", text: "Convert between bytes, KB, MB, GB, and TB." },
    ],
    faq: [
      { q: "Does it handle temperature correctly?", a: "Yes. Temperature uses offset formulas (not simple multiplication), so °C, °F and K convert accurately." },
      { q: "Are data units decimal or binary?", a: "Data units use binary multiples (1 KB = 1024 B)." },
      { q: "Is anything uploaded?", a: "No. All conversion happens in your browser." },
    ],
    guideSlug: "unit-converter",
    relatedTools: ["byte-converter", "radix-converter", "roman-numeral"],
  },

  "color-contrast": {
    title: "Color Contrast Checker",
    desc: "Check WCAG color contrast ratio",
    icon: "🎨",
    category: CATEGORIES.dev,
    seoTitle: "Color Contrast Checker Free — WCAG Online Tool",
    seoDesc: "Free color contrast checker online. Test text/background contrast against WCAG AA and AAA. 100% browser-based.",
    seoKeywords: ["color contrast checker online free", "wcag contrast checker free", "accessibility color contrast online", "check contrast ratio online free", "contrast ratio calculator free", "wcag aa checker online free", "color accessibility checker free", "text contrast checker online"],
    description: "Compute the WCAG contrast ratio between text and background colors and see whether they meet AA and AAA thresholds for normal and large text.",
    howToUse: [
      { heading: "Pick colors", text: "Set the text color and background color." },
      { heading: "Read the ratio", text: "See the contrast ratio and a live text preview." },
      { heading: "Check compliance", text: "See which WCAG AA/AAA criteria pass." },
    ],
    useCases: [
      { title: "Accessible design", text: "Make sure text stays readable for low-vision users." },
      { title: "Design QA", text: "Verify a palette before shipping a theme." },
      { title: "Dark mode", text: "Test foreground/background pairs in either theme." },
    ],
    faq: [
      { q: "What ratio do I need?", a: "WCAG AA requires 4.5:1 for normal text and 3:1 for large text; AAA requires 7:1 and 4.5:1 respectively." },
      { q: "How is the ratio computed?", a: "From the relative luminance of each color using the WCAG 2.x formula, with the lighter color on top." },
      { q: "Is my input uploaded?", a: "No. Calculation runs entirely in your browser." },
    ],
    relatedTools: ["color-picker", "image-color-palette", "gradient-generator"],
  },

  "percentage-calculator": {
    title: "Percentage Calculator",
    desc: "Calculate percentages and changes",
    icon: "％",
    category: CATEGORIES.utility,
    seoTitle: "Percentage Calculator Free — Online Tool",
    seoDesc: "Free percentage calculator online. Find X% of Y, percentage change, and increase/decrease. 100% browser-based.",
    seoKeywords: ["percentage calculator online free", "percent of calculator free", "percentage change calculator online", "percent increase calculator free", "what percent of calculator online", "percentage difference calculator free", "free percentage tool browser", "percent calculator no signup free"],
    description: "Calculate what X% of Y is, what percent X is of Y, percentage change between two values, and increase/decrease by a percentage.",
    howToUse: [
      { heading: "Choose a mode", text: "Pick the question you want to answer." },
      { heading: "Enter two values", text: "Fill in the two numbers." },
      { heading: "Read the result", text: "The answer and the formula appear instantly." },
    ],
    useCases: [
      { title: "Discounts", text: "Work out a sale price or the percentage off." },
      { title: "Finance", text: "Compute gains, losses, and percentage change." },
      { title: "Statistics", text: "Quickly find what share one number is of another." },
    ],
    faq: [
      { q: "How is percentage change calculated?", a: "As ((new − old) / |old|) × 100, so a drop from 200 to 150 reads as −25%." },
      { q: "Does it round results?", a: "No. Results are shown at full precision so you can round as needed." },
      { q: "Is anything sent to a server?", a: "No. All math runs locally in your browser." },
    ],
    relatedTools: ["unit-converter", "byte-converter", "sum", "scientific-calculator"],
  },

  "gradient-generator": {
    title: "CSS Gradient Generator",
    desc: "Create CSS linear and radial gradients",
    icon: "🌈",
    category: CATEGORIES.dev,
    seoTitle: "CSS Gradient Generator Free — Online Tool",
    seoDesc: "Free CSS gradient generator online. Build linear and radial gradients visually and copy the CSS. 100% browser-based.",
    seoKeywords: ["css gradient generator online free", "linear gradient generator free", "radial gradient generator online", "css gradient maker no signup free", "free css gradient tool browser", "gradient css generator online free", "background gradient generator free", "css linear gradient maker online"],
    description: "Visually build CSS linear and radial gradients with custom color stops and angles, preview live, and copy the generated CSS.",
    howToUse: [
      { heading: "Pick a type", text: "Choose linear (with angle) or radial." },
      { heading: "Add color stops", text: "Set colors and positions; add or remove stops." },
      { heading: "Copy the CSS", text: "Grab the background declaration and paste it in." },
    ],
    useCases: [
      { title: "Hero backgrounds", text: "Create eye-catching section backgrounds." },
      { title: "Buttons", text: "Design gradient call-to-action styles." },
      { title: "Design systems", text: "Produce consistent gradient tokens." },
    ],
    faq: [
      { q: "What CSS does it output?", a: "A background declaration using linear-gradient(angle, ...) or radial-gradient(circle, ...)." },
      { q: "How many color stops can I use?", a: "At least two, and you can add as many more as you need." },
      { q: "Is this saved anywhere?", a: "No. The gradient is built locally and nothing is uploaded." },
    ],
    relatedTools: ["color-picker", "color-contrast", "svg-editor"],
  },

  "timezone-converter": {
    title: "Timezone Converter",
    desc: "Convert time between timezones",
    icon: "🌍",
    category: CATEGORIES.time,
    seoTitle: "Timezone Converter Free — Online Tool",
    seoDesc: "Free timezone converter online. Convert date and time between world timezones with DST. 100% browser-based.",
    seoKeywords: ["timezone converter online free", "time zone converter free", "convert time between timezones online", "utc to local time converter free", "world time converter online free", "timezone conversion no signup free", "time zone calculator online free", "free timezone converter browser"],
    description: "Convert a date and time from one IANA timezone to another, with correct daylight-saving handling and UTC offset labels.",
    howToUse: [
      { heading: "Enter a date/time", text: "Pick the local wall-clock date and time." },
      { heading: "Choose zones", text: "Select the source and target timezones." },
      { heading: "Read the result", text: "The converted time and UTC value appear instantly." },
    ],
    useCases: [
      { title: "Scheduling calls", text: "Find a meeting time that works across regions." },
      { title: "Travel", text: "See what time it will be at your destination." },
      { title: "Logs", text: "Translate timestamps between zones." },
    ],
    faq: [
      { q: "Does it account for daylight saving?", a: "Yes. It uses your browser's IANA timezone database, so DST transitions are handled correctly." },
      { q: "Which timezones are available?", a: "A curated list of common global timezones, including UTC and major cities." },
      { q: "Is my input uploaded?", a: "No. Conversion happens locally in your browser." },
    ],
    relatedTools: ["unix-to-date", "time-between-dates", "discord-timestamp"],
  },

  "fake-data-generator": {
    title: "Fake Data Generator",
    desc: "Generate mock person data",
    icon: "🧪",
    category: CATEGORIES.utility,
    seoTitle: "Fake Data Generator Free — Online Tool",
    seoDesc: "Free fake data generator online. Create mock names, emails, phones and addresses as JSON or CSV. 100% browser-based.",
    seoKeywords: ["fake data generator online free", "mock data generator free", "test data generator online free", "fake name generator online", "random user data generator free", "dummy data generator online free", "fake csv generator free", "test data no signup free"],
    description: "Generate realistic-looking mock records — name, email, phone, company, address, date — as JSON, CSV, or plain text for testing and demos.",
    howToUse: [
      { heading: "Set the row count", text: "Choose how many records to generate (1-500)." },
      { heading: "Pick a format", text: "Select JSON, CSV, or plain text." },
      { heading: "Copy or download", text: "Generate, then copy or download the output." },
    ],
    useCases: [
      { title: "UI mocks", text: "Populate tables and lists with realistic data." },
      { title: "Test fixtures", text: "Seed tests with varied sample records." },
      { title: "Demos", text: "Avoid using real personal data in screenshots." },
    ],
    faq: [
      { q: "Is the data real?", a: "No. Every record is randomly generated locally and does not correspond to real people." },
      { q: "Can I export as CSV?", a: "Yes. Choose the CSV format and download it directly." },
      { q: "Is anything uploaded?", a: "No. Generation runs entirely in your browser." },
    ],
    relatedTools: ["random-string", "lorem-ipsum", "password-generator"],
  },

  "hmac-generator": {
    title: "HMAC Generator",
    desc: "Generate HMAC signatures",
    icon: "🔏",
    category: CATEGORIES.encryption,
    seoTitle: "HMAC Generator Free — Online Tool",
    seoDesc: "Free HMAC generator online. Compute HMAC-SHA1/256/384/512 in hex or Base64. 100% browser-based, nothing uploaded.",
    seoKeywords: ["hmac generator online free", "hmac sha256 generator free", "hmac sha1 online free", "compute hmac online free", "hmac signature generator free", "hmac sha512 online free", "free hmac tool browser", "hmac calculator online free"],
    description: "Compute HMAC (Hash-based Message Authentication Code) for a message and secret key using SHA-1/256/384/512, output as hex or Base64.",
    howToUse: [
      { heading: "Enter a message", text: "Type or paste the message to authenticate." },
      { heading: "Enter a secret key", text: "Provide the shared secret." },
      { heading: "Compute", text: "Pick the hash algorithm and compute the signature." },
    ],
    useCases: [
      { title: "API signing", text: "Produce HMAC signatures for webhook verification." },
      { title: "Verify integrity", text: "Reproduce a signature to confirm data integrity." },
      { title: "Debug auth", text: "Compare computed vs expected signatures." },
    ],
    faq: [
      { q: "Which algorithms are supported?", a: "HMAC-SHA1, HMAC-SHA256, HMAC-SHA384, and HMAC-SHA512." },
      { q: "Is my secret key safe?", a: "Yes. Computation uses the Web Crypto API in your browser; the key never leaves the page." },
      { q: "Can I get Base64 output?", a: "Yes. Both hex and Base64 encodings are shown." },
    ],
    relatedTools: ["hash", "jwt-generator", "base64"],
  },

  "jwt-generator": {
    title: "JWT Generator",
    desc: "Sign JSON Web Tokens (HS256/384/512)",
    icon: "🎫",
    category: CATEGORIES.encryption,
    seoTitle: "JWT Generator Free — Online Tool",
    seoDesc: "Free JWT generator online. Sign JSON Web Tokens with HS256/384/512 in your browser. No signup, nothing uploaded.",
    seoKeywords: ["jwt generator online free", "json web token generator free", "jwt hs256 generator online", "sign jwt online free", "jwt encoder online free", "create jwt token online free", "jwt signing tool no signup free", "free jwt generator browser"],
    description: "Build and sign a JSON Web Token from a custom header and payload using HMAC (HS256/384/512), entirely in your browser.",
    howToUse: [
      { heading: "Choose an algorithm", text: "Select HS256, HS384, or HS512." },
      { heading: "Edit the payload", text: "Enter the claims as JSON." },
      { heading: "Sign", text: "Enter the secret and generate the token." },
    ],
    useCases: [
      { title: "API testing", text: "Create tokens to test authenticated endpoints." },
      { title: "Local development", text: "Mock JWTs without a backend." },
      { title: "Learning JWTs", text: "See how header, payload, and signature fit together." },
    ],
    faq: [
      { q: "Which algorithms are supported?", a: "HMAC-based HS256, HS384, and HS512." },
      { q: "Is my secret uploaded?", a: "No. Signing happens in your browser via the Web Crypto API; the secret never leaves the page." },
      { q: "Should I use this in production?", a: "Use it for testing and development. Verify signatures server-side and never ship secrets in client code." },
    ],
    relatedTools: ["jwt", "hmac-generator", "base64"],
  },

  "otp-generator": {
    title: "OTP Generator (TOTP/HOTP)",
    desc: "Generate TOTP and HOTP codes",
    icon: "🔢",
    category: CATEGORIES.encryption,
    seoTitle: "TOTP Generator Free — Online OTP Tool",
    seoDesc: "Free TOTP/HOTP generator online. Compute RFC 6238 one-time codes from a Base32 secret locally. No signup, no upload.",
    seoKeywords: ["totp generator online free", "otp generator online free", "hotp generator free", "authenticator code generator online", "2fa code generator free", "totp calculator online free", "one time password generator free", "free totp tool browser"],
    description: "Compute TOTP (RFC 6238) and HOTP (RFC 4226) one-time passwords from a Base32 secret, with digits, period, and algorithm options.",
    howToUse: [
      { heading: "Enter the secret", text: "Paste the Base32 secret from your authenticator setup." },
      { heading: "Choose mode", text: "Use TOTP (time-based) or HOTP (counter-based)." },
      { heading: "Read the code", text: "The current one-time code updates automatically." },
    ],
    useCases: [
      { title: "Verify a secret", text: "Check a TOTP secret matches your authenticator app." },
      { title: "Develop 2FA", text: "Test TOTP/HOTP implementations against known secrets." },
      { title: "Recover access", text: "Recompute a code when your phone isn't handy (use with care)." },
    ],
    faq: [
      { q: "Which algorithms are supported?", a: "SHA-1 (standard for TOTP), SHA-256, and SHA-512." },
      { q: "Is my secret uploaded?", a: "No. Codes are computed locally with the Web Crypto API; the secret never leaves your browser." },
      { q: "Why does my code differ from my app?", a: "Check that the secret, digits, period, and algorithm match your app's setup." },
    ],
    relatedTools: ["hmac-generator", "jwt-generator", "qrcode"],
  },

  "placeholder-generator": {
    title: "Placeholder Image Generator",
    desc: "Generate placeholder images as SVG/PNG",
    icon: "🖼️",
    category: CATEGORIES.utility,
    seoTitle: "Placeholder Image Generator Free — Online Tool",
    seoDesc: "Free placeholder image generator online. Create custom-size SVG and PNG placeholders with text. 100% browser-based.",
    seoKeywords: ["placeholder image generator online free", "placeholder image maker free", "dummy image generator online", "svg placeholder generator free", "placeholder png generator online", "custom placeholder image free", "mockup image generator online free", "free placeholder image tool"],
    description: "Generate placeholder images at any size with custom background color, text color, and label — preview, then download as SVG or PNG.",
    howToUse: [
      { heading: "Set dimensions", text: "Enter the width and height in pixels." },
      { heading: "Style it", text: "Choose background and text colors and an optional label." },
      { heading: "Download", text: "Preview live, then download as SVG or PNG." },
    ],
    useCases: [
      { title: "Layout mockups", text: "Fill image slots while designing a page." },
      { title: "Demos", text: "Add neutral images to prototypes and screenshots." },
      { title: "Design specs", text: "Produce size-labeled blocks for handoff." },
    ],
    faq: [
      { q: "What formats can I download?", a: "Both SVG (vector) and PNG (raster, rendered at your chosen size)." },
      { q: "Can I use my own text?", a: "Yes. Enter any label; leave it empty to show the dimensions instead." },
      { q: "Is anything uploaded?", a: "No. Images are generated locally in your browser." },
    ],
    relatedTools: ["qrcode", "svg-editor", "image-favicon"],
  },

  "qr-scanner": {
    title: "QR Code Scanner",
    desc: "Scan QR codes from camera or image",
    icon: "📷",
    category: CATEGORIES.utility,
    seoTitle: "QR Code Scanner Free — Online Tool",
    seoDesc: "Free QR code scanner online. Scan QR codes with your camera or from an image, locally in your browser. No upload.",
    seoKeywords: ["qr code scanner online free", "scan qr code online free", "qr reader online free", "scan qr code from image free", "qr code reader no signup free", "online qr scanner browser", "free qr code scanner tool", "qr code decode online free"],
    description: "Scan QR codes using your device camera or by uploading an image. Decoding runs in the browser with the native BarcodeDetector API — no image is uploaded.",
    howToUse: [
      { heading: "Allow camera or upload", text: "Start the camera, or upload an image containing a QR code." },
      { heading: "Detect", text: "Point at the code; results appear as they are found." },
      { heading: "Copy the value", text: "Copy the decoded text or URL." },
    ],
    useCases: [
      { title: "Quick scans", text: "Read a QR code without installing an app." },
      { title: "From screenshots", text: "Decode a QR code in an image you already have." },
      { title: "Privacy", text: "Decode locally instead of sending the image to a service." },
    ],
    faq: [
      { q: "Which browsers are supported?", a: "Chrome and Edge (desktop and Android) expose the native BarcodeDetector API. The tool shows a clear notice on browsers that don't." },
      { q: "Is my camera feed uploaded?", a: "No. Detection runs locally in your browser; no frames or images are sent anywhere." },
      { q: "Can it read from a saved image?", a: "Yes. Upload a screenshot or photo containing a QR code to decode it." },
    ],
    relatedTools: ["qrcode", "barcode", "image-info"],
  },

  // ==================== Universal Converter (2026-12-09) ====================
  "universal-converter": {
    title: "Universal File Converter",
    desc: "Convert documents, images, audio and video locally in your browser. 100+ formats via WebCodecs and WASM engines.",
    icon: "🔄",
    category: CATEGORIES.converter,
    badge: "Local",
    description:
      "<p>Convert between 100+ file formats without uploading anything. Craftisle runs the conversion engines directly in your browser — WebCodecs for common audio/video, ffmpeg.wasm for the long tail, and LibreOffice WASM for Office documents.</p>" +
      "<p><strong>Privacy:</strong> your file never leaves your device. No account, no server, no watermark.</p>",
    howToUse: [
      { heading: "Choose a file", text: "Drop any document, image, audio or video file — or click to browse." },
      { heading: "Pick a target format", text: "Only formats this file can actually become are shown." },
      { heading: "Convert and download", text: "The engine loads on demand and shows progress. Larger engines are downloaded once and cached by your browser." },
    ],
    useCases: [
      { title: "Office to PDF", text: "DOCX, XLSX, PPTX → PDF without Microsoft Office installed." },
      { title: "Video long tail", text: "AVI, FLV, WMV, MOV → MP4 in the browser." },
      { title: "Privacy-sensitive files", text: "Convert without sending the file to a server." },
    ],
    faq: [
      { q: "Is my file uploaded?", a: "No. All conversion runs locally in your browser via WebCodecs and WebAssembly. The file is never transmitted." },
      { q: "Why is the first document conversion slow?", a: "LibreOffice WASM is ~237MB and takes around 80 seconds to initialize the first time. Your browser caches it, so later conversions are fast." },
      { q: "Can PDF become DOCX?", a: "No. LibreOffice imports PDF as a Draw document, so PDF→Office formats are not supported. PDF→PNG/JPG/SVG/HTML/TXT works." },
      { q: "Which formats are supported?", a: "Documents: DOC/DOCX/XLS/XLSX/PPT/PPTX/ODT/ODS/ODP/RTF/TXT/HTML/CSV/EPUB/PDF. Media: MP4/WebM/MKV/AVI/MOV/FLV/WMV/MP3/WAV/FLAC/OGG/AAC/WMA/AIFF/OPUS and more." },
    ],
    relatedTools: ["pdf-workbench", "video-studio", "audio-studio", "file-toolbox"],
  },
  // ==================== InBrowser B1 (2026-12) ====================
  "date-age-calculator": {
    title: "Date & Age Calculator",
    desc: "Work out age, next birthday and the gap between two dates.",
    icon: "📅",
    category: CATEGORIES.time,
    stars: 5,
    seoTitle: "Age Calculator — Free Birthday Date Tool",
    seoDesc: "Free age calculator: get exact age, next birthday countdown and the gap between two dates. Runs in your browser with no upload and no sign-up required.",
    seoKeywords: [
      "age calculator by date of birth",
      "how old am i today",
      "birthday countdown calculator",
      "days between two dates calculator",
      "date difference calculator online",
      "calculate age from birth date free",
      "next birthday calculator weekday",
      "business days between dates",
      "working days calculator no upload",
      "calendar month difference calculator",
      "leap year birthday calculator",
      "age in months and days",
    ],
    description:
      "<p>The Date &amp; Age Calculator answers three everyday questions at once: how old someone is on a chosen date, when the next birthday falls, and how far apart any two calendar dates are. Results are shown in years, months and days, plus total days, weeks, months and hours so you can lift the number straight into a form.</p>" +
      "<p>All date arithmetic is done on the device with plain calendar maths. Nothing is submitted, there is no sign-up and no tracking — the two dates you type never leave this browser tab. Because the calculation ignores time zones on purpose, a birth date on the 1st of a month always reads the same regardless of where you are.</p>" +
      "<p>Business days are counted as Monday to Friday only. Public holidays differ by country and company, so no holiday calendar is assumed — read that figure as the calendar weekday count, not as a payroll promise.</p>",
    howToUse: [
      { heading: "Pick a birth or start date", text: "Use the first field to select a birth date, hire date or any starting day. The picker accepts the YYYY-MM-DD form your browser emits." },
      { heading: "Optionally set a reference date", text: "Leave the second field blank to use today, or choose a specific date to work out an age as of a deadline or an anniversary." },
      { heading: "Read the result table", text: "Age, next birthday and the gap between the two dates update as you type. The table also lists total weeks, months, hours and Monday-to-Friday days." },
      { heading: "Copy the numbers", text: "Press Copy to put every row on the clipboard as plain text, or Reset to clear both dates and start again." },
    ],
    useCases: [
      { title: "Filling in forms", text: "Get an exact age in years, months and days for visa, school or insurance paperwork." },
      { title: "Planning a birthday", text: "See how many days are left and which weekday the next birthday lands on." },
      { title: "Project timelines", text: "Count the calendar days and weekdays between a start date and a deadline." },
    ],
    faq: [
      { q: "Is my date of birth sent anywhere?", a: "No. The calculation runs entirely in your browser using plain calendar arithmetic. No request is made, so the dates you enter stay on your device." },
      { q: "Which time zone do you use?", a: "None. Dates are compared as calendar triples (year, month, day) instead of timestamps, which is why the answer does not shift when you travel or when daylight saving changes." },
      { q: "How is a February 29 birthday handled?", a: "In a non-leap year the birthday is treated as February 28 and the result table adds a note so the assumption is visible instead of hidden." },
      { q: "Do business days exclude holidays?", a: "No. Business days count Monday to Friday only. Holiday calendars differ by country and employer, so we do not invent one." },
      { q: "Can I calculate backwards from a future date?", a: "Yes. Set the reference date earlier than the birth date and swap the two fields — the tool tells you when the order is wrong instead of returning a negative age." },
    ],
    relatedTools: ["time-between-dates", "unix-to-date", "seconds-to-time", "days-to-hours", "check-leap-years", "countdown", "discord-timestamp", "hours-to-days"],
  },

  "scientific-calculator": {
    title: "Scientific Calculator",
    desc: "Full scientific calculator with trig, logs, powers and memory.",
    icon: "🧮",
    category: CATEGORIES.utility,
    stars: 5,
    seoTitle: "Scientific Calculator — Free Online Math",
    seoDesc: "Free online scientific calculator with trig, logs, powers, roots and factorials. Type a full expression and get an answer instantly — no upload, no sign-up.",
    seoKeywords: [
      "scientific calculator online free",
      "calculator with sin cos tan",
      "expression calculator with parentheses",
      "factorial calculator online",
      "log and ln calculator free",
      "degrees radians calculator online",
      "scientific calculator no install",
      "order of operations calculator",
      "square root and power calculator",
      "online calculator with pi and e",
      "math expression evaluator browser",
      "free calculator for students",
    ],
    description:
      "<p>A scientific calculator you can drive from the keyboard: type a whole expression such as <code>2 * sin(30) + sqrt(16) - 3!</code> and read the answer straight away. It understands operator precedence, parentheses, powers, modulo, postfix factorial, unary minus and implicit multiplication like <code>2(3+4)</code> or <code>3pi</code>.</p>" +
      "<p>Functions include sin, cos, tan, asin, acos, atan, sinh, cosh, tanh, log, log10, ln, sqrt, cbrt, abs, exp, floor, ceil, round and sign, plus the constants pi, e and tau. A degree/radian switch controls the trigonometric functions only, which is exactly how a physical calculator behaves.</p>" +
      "<p>The parser is written from scratch and runs entirely in this browser tab, so there is no upload and no third-party maths service. When something is wrong you get the position of the problem — for instance <code>Unexpected ')' at 7</code> — instead of a blank result.</p>",
    howToUse: [
      { heading: "Type an expression", text: "Enter the whole formula in one go: numbers, operators, parentheses and function names, for example sqrt(2) * 10 ^ 3." },
      { heading: "Choose the angle unit", text: "Switch between degrees and radians before evaluating a trigonometric function. The default is degrees." },
      { heading: "Read the result", text: "The answer, the normalised expression and the active angle unit appear immediately in the result table." },
      { heading: "Fix or copy", text: "If a bracket is missing the closing one is added for you. Press Copy to take the answer, or Reset to clear the expression." },
    ],
    useCases: [
      { title: "Homework and exams practice", text: "Check order of operations and trig answers without installing a maths package." },
      { title: "Quick engineering sums", text: "Evaluate a chain of operations in one line instead of keying intermediate values." },
      { title: "Converting angles", text: "Toggle degrees and radians to see how the same trig expression behaves in each unit." },
    ],
    faq: [
      { q: "Does it follow normal operator precedence?", a: "Yes. Powers bind tightest, then unary minus, multiplication and division, then addition and subtraction. Use parentheses whenever you want to be explicit." },
      { q: "Why does sin(30) return 0.5?", a: "Because the angle unit defaults to degrees. Switch the selector to radians and the same expression is evaluated as 30 radians." },
      { q: "What does implicit multiplication do?", a: "Writing 2(3+4) or 3pi is treated as 2 * (3+4) and 3 * pi. This matches how people write maths by hand, and it removes a common syntax error." },
      { q: "Is there a memory register?", a: "The tool keeps the expression you are editing rather than a separate M register. Copy the result into the next expression, or keep the previous value by pasting it in." },
      { q: "Why did I get a position error?", a: "Errors report the character that stopped the parser, such as an unclosed bracket, an unknown function name, division by zero or a factorial of a negative number." },
    ],
    relatedTools: ["calculators", "percentage-calculator", "unit-converter", "sum", "radix-converter", "byte-converter"],
  },

  "subtitle-converter": {
    title: "Subtitle Converter",
    desc: "Convert SRT, VTT and ASS subtitles and shift the timeline.",
    icon: "🎞️",
    category: CATEGORIES.text,
    stars: 4,
    seoTitle: "Subtitle Converter — Free SRT VTT ASS Tool",
    seoDesc: "Convert subtitles between SRT, WebVTT and ASS/SSA and shift the timeline by milliseconds. Paste the file and download the result — no upload, all local.",
    seoKeywords: [
      "srt to vtt converter online",
      "vtt to srt converter free",
      "ass to srt converter",
      "srt to ass converter online",
      "shift subtitle timing online",
      "subtitle time offset tool",
      "convert subtitles without upload",
      "webvtt converter browser",
      "subtitle format converter free",
      "fix subtitle sync milliseconds",
      "ssa to srt converter",
      "online subtitle converter no signup",
    ],
    description:
      "<p>Paste a subtitle file and convert it between the three formats that cover almost everything: SubRip (SRT), WebVTT (VTT) and Advanced SubStation Alpha (ASS/SSA). You can also shift the whole timeline by a number of milliseconds, optionally starting from a specific cue, which fixes the classic off-by-two-seconds problem without touching a single timestamp by hand.</p>" +
      "<p>Parsing and writing are hand-written and run entirely inside this browser tab. Your script, dialogue and timing information are never uploaded, and there is no account or watermark. The output is written straight back into the text area so you can copy it or download it as a file.</p>" +
      "<p>ASS handling is honest about scope: only <code>Dialogue</code> lines inside <code>[Events]</code> are read, and override tags such as <code>{\\an8}</code> plus <code>\\N</code> line breaks are carried through untouched. Typesetting effects, karaoke timing and embedded fonts are not interpreted — this is a converter, not a renderer.</p>",
    howToUse: [
      { heading: "Paste the subtitle source", text: "Drop the contents of your .srt, .vtt or .ass file into the left box, or paste a single cue to test the conversion." },
      { heading: "Pick input and output formats", text: "Choose the format you are pasting and the format you need. SRT, WebVTT and ASS are available in both directions." },
      { heading: "Shift the timeline if needed", text: "Enter a positive or negative millisecond offset, and optionally the cue number to start from. Negative results clamp at 00:00:00.000." },
      { heading: "Copy or download", text: "The converted file appears on the right. Copy it to the clipboard or download it with the matching extension." },
    ],
    useCases: [
      { title: "Publishing to the web", text: "Turn an SRT file into WebVTT so the browser video element can load it as a native track." },
      { title: "Fixing subtitle drift", text: "Apply a uniform millisecond offset to bring a subtitle track back in sync after an intro was added." },
      { title: "Working with ASS projects", text: "Pull dialogue out of an ASS script into plain SRT for a different player or editor." },
    ],
    faq: [
      { q: "Is my subtitle file uploaded?", a: "No. The converter parses and rewrites the text inside your browser. Nothing is sent to a server, which matters because scripts are unpublished creative work." },
      { q: "Does it keep WebVTT cue settings?", a: "Yes. Settings such as line:90% or align:start are stored on the cue and written back at the end of the timing line when the output format is WebVTT." },
      { q: "Are ASS styles and effects preserved?", a: "The style name, actor name, override tags and \\N line breaks are preserved. Decorative effects, karaoke timing and embedded fonts are not interpreted, and ASS output uses a single Default style." },
      { q: "How do I fix subtitles that are only wrong after a point?", a: "Set the shift-from field to the first cue number that should move. Earlier cues stay exactly as they were while later ones shift by the offset." },
      { q: "Why is my file reported as unrecognised?", a: "The format is detected from the content, so a file with no timing lines, no WEBVTT header and no [Events] section cannot be read. Pick the format explicitly if the auto-detection guessed wrong." },
    ],
    relatedTools: ["video-studio", "video-compress", "text-formatter", "diff", "text-replacer", "wrap-lines", "truncate-lines"],
  },

  "json-schema-validator": {
    title: "JSON Schema Validator",
    desc: "Validate JSON against a schema and see the exact error path.",
    icon: "✅",
    category: CATEGORIES.json,
    stars: 5,
    seoTitle: "JSON Schema Validator — Free Online Check",
    seoDesc: "Validate JSON against a JSON Schema and get the exact failing path for every error. Paste, validate, read — runs in your browser with no upload and no sign-up.",
    seoKeywords: [
      "json schema validator online",
      "validate json against schema free",
      "json schema error path checker",
      "required properties validator",
      "json schema draft 7 validator",
      "check json structure online",
      "json validation no upload",
      "json schema additionalProperties check",
      "validate json array items",
      "json schema anyOf oneOf validator",
      "json payload validator browser",
      "json schema online tool free",
    ],
    description:
      "<p>Paste a JSON document on the left and a JSON Schema on the right, and this validator lists every place where the document breaks the contract. Each problem is printed with the path that failed, for example <code>$.items[3].price: expected number, got string</code>, so you can jump straight to the offending value instead of guessing.</p>" +
      "<p>The checker supports the keywords people actually write: type (including unions), enum, const, required, properties, additionalProperties, items and tuple items, pattern, minLength, maxLength, minimum, maximum, exclusiveMinimum, exclusiveMaximum, multipleOf, minItems, maxItems, uniqueItems, allOf, anyOf, oneOf, not, and local $ref into #/definitions or #/$defs.</p>" +
      "<p>Everything runs in the browser tab. Schemas and payloads frequently contain internal field names, so keeping the whole check on the device is the point: no upload, no account, no analytics on your data.</p>",
    howToUse: [
      { heading: "Paste your JSON document", text: "Put the payload on the left. The box checks syntax first and reports the parse position if the document is malformed." },
      { heading: "Paste the JSON Schema", text: "Replace the sample schema with your own. It must be a JSON object such as {\"type\":\"object\"}." },
      { heading: "Validate", text: "The report on the right says Valid with the number of nodes checked, or lists every failing path with the reason." },
      { heading: "Copy the report", text: "Use Copy or Download to share the failure list with a colleague, then fix the document and validate again." },
    ],
    useCases: [
      { title: "Debugging API payloads", text: "Find out which field broke a request without sending production data to an online validator." },
      { title: "Reviewing contract changes", text: "Check that a sample response still satisfies the published schema after a backend change." },
      { title: "Teaching schema rules", text: "Show a class exactly which path fails when required, type or additionalProperties rules are broken." },
    ],
    faq: [
      { q: "Which schema version is supported?", a: "The validator implements a draft-07 style subset: type, enum, const, required, properties, additionalProperties, items, string, number and array constraints, the allOf/anyOf/oneOf/not combinators and local $ref. Modern 2019-09/2020-12 keywords are accepted where they overlap." },
      { q: "Does it check format values like email or date?", a: "No. Semantic format checks are deliberately out of scope — the tool validates structure and constraints, and tells you when a string only needs to look like a pattern." },
      { q: "Can I reference a definition elsewhere in the schema?", a: "Yes, but only inside the same document, using #/definitions/name or #/$defs/name. Remote references would require a network request, which this tool never makes." },
      { q: "Is my schema uploaded?", a: "No. Both the document and the schema are parsed in your browser and discarded when you close the tab. Schemas often reveal internal naming, so nothing is transmitted." },
      { q: "What happens with a recursive schema?", a: "Recursive $ref chains are followed up to a fixed depth. Beyond that the validator stops and reports that the nesting is too deep instead of hanging the tab." },
    ],
    relatedTools: ["json-studio", "json-validator", "json-formatter", "json-minify", "json-to-typescript-zod", "json-comparison"],
  },

  "json-to-typescript-zod": {
    title: "JSON to TypeScript & Zod",
    desc: "Turn JSON into TypeScript interfaces and Zod schemas.",
    icon: "🧩",
    category: CATEGORIES.json,
    stars: 4,
    seoTitle: "JSON to TypeScript & Zod — Free Generator",
    seoDesc: "Paste JSON and get TypeScript interfaces plus a matching Zod schema instantly. Choose interface or type, optional fields and strict mode — no upload, free.",
    seoKeywords: [
      "json to typescript interface generator",
      "json to zod schema converter",
      "generate typescript types from json",
      "json to ts online free",
      "zod schema generator from json",
      "typescript interface from json response",
      "json to type converter no upload",
      "infer typescript type from json sample",
      "zod strict schema generator",
      "json to types and schema",
      "convert json to typescript online",
      "free json code generator",
    ],
    description:
      "<p>Paste a JSON sample and get two things back at once: TypeScript declarations and a matching Zod schema. The inference reuses the same engine as Craftisle JSON Studio, so the shapes you see here agree with what the studio reports for the same document.</p>" +
      "<p>You control the details that make generated code usable: the root name, whether you want <code>interface</code> or <code>type</code> syntax, whether properties missing from some array samples become optional, whether whole numbers use <code>z.number().int()</code>, whether the root object gets <code>.strict()</code>, and whether an <code>z.infer</code> helper type is emitted.</p>" +
      "<p>Nested objects are emitted inline so the file always compiles as a single self-contained module. The generator runs entirely in this browser tab — no upload, no sign-up and no code leaves your machine, which matters when the sample is a real API response.</p>",
    howToUse: [
      { heading: "Paste a JSON sample", text: "Use a typical response, ideally with the nested objects and arrays your real data has. Arrays influence the optional-field inference." },
      { heading: "Name the root type", text: "Change the root name from Root to something like User or OrderResponse so the generated identifiers read well." },
      { heading: "Pick your options", text: "Choose interface or type syntax, toggle optional fields, strict mode, integer detection and the z.infer helper." },
      { heading: "Copy the output", text: "The right box holds the TypeScript block and the Zod schema. Copy it or download it as a .ts file." },
    ],
    useCases: [
      { title: "Typing an API response", text: "Drop in a sample payload and get interfaces plus runtime validation in one step." },
      { title: "Bootstrapping validation", text: "Start a Zod schema from real data instead of writing every field by hand." },
      { title: "Reviewing a contract", text: "Generate types from a sample, then compare them against the documented response shape." },
    ],
    faq: [
      { q: "Is my JSON uploaded?", a: "No. Parsing, inference and code generation all happen inside your browser tab. Real API responses often contain customer data, so nothing is transmitted." },
      { q: "How are optional fields decided?", a: "When an array holds several objects that do not share the same keys, a property missing from some samples is marked optional in TypeScript and gets .optional() in Zod. Turn the option off to make every field required." },
      { q: "Why are nested objects inline instead of separate interfaces?", a: "Inline objects always compile, with no hoisting, name collisions or ordering problems. If you prefer named sub-types you can lift them out afterwards." },
      { q: "Does it handle null and mixed types?", a: "A value that is null infers null, and a property whose samples disagree infers unknown (z.unknown()). That keeps the generated code compiling instead of guessing a union." },
      { q: "Which Zod version does the output target?", a: "The generated code uses the standard z.object, z.array, z.string, z.number, z.boolean, z.record and z.unknown builders plus .optional(), .int() and .strict(), which are stable across Zod 3 and 4." },
    ],
    relatedTools: ["json-studio", "json-schema-validator", "json-formatter", "json-to-csv", "json-to-xml", "yaml-formatter", "json-validator"],
  },

  "json-ld-generator": {
    title: "JSON-LD Generator",
    desc: "Build JSON-LD structured data for articles, products and FAQs.",
    icon: "🧬",
    category: CATEGORIES.dev,
    stars: 4,
    seoTitle: "JSON-LD Generator — Free Schema Markup Tool",
    seoDesc: "Build schema.org JSON-LD for articles, products, FAQs, events, recipes and breadcrumbs. Fill the fields, copy the snippet — no upload, no sign-up needed.",
    seoKeywords: [
      "json-ld generator online free",
      "schema.org structured data generator",
      "faqpage json-ld builder",
      "product schema markup generator",
      "article json-ld generator",
      "breadcrumblist json-ld tool",
      "recipe schema generator free",
      "howto schema markup builder",
      "structured data for google free",
      "json-ld script tag generator",
      "event schema generator online",
      "schema markup without plugin",
    ],
    description:
      "<p>Structured data is what lets a search engine show rich results — the FAQ accordion, the price and star rating, the breadcrumb trail. This generator builds that JSON-LD from a short <code>key: value</code> block instead of asking you to remember every schema.org property name.</p>" +
      "<p>Ten templates are included: Article / BlogPosting, Product (with Offer and AggregateRating), FAQPage, Organization and LocalBusiness, BreadcrumbList, Event, Recipe, HowTo, Person and VideoObject. Required fields are listed next to the editor, empty keys are dropped from the output, and the result is valid JSON you can paste straight into a <code>&lt;script type=\"application/ld+json\"&gt;</code> block — or copy with the tag already wrapped around it.</p>" +
      "<p>The builder runs entirely in this browser tab. Nothing is uploaded and no account is needed, which matters when you are preparing markup for a client's unreleased page.</p>",
    howToUse: [
      { heading: "Pick a schema type", text: "Choose the type you need from the dropdown. The editor reloads with that template's keys pre-filled." },
      { heading: "Fill in the fields", text: "Edit the key: value lines. Keys marked with an asterisk are required for a valid rich result; multi-line values can continue on the next line." },
      { heading: "Read the JSON-LD", text: "The output panel shows the generated document, with the script tag added when the toggle is on." },
      { heading: "Copy or download", text: "Use Copy to paste it into your page head, or Download to keep the snippet as a .json file." },
    ],
    useCases: [
      { title: "FAQ sections", text: "Turn a list of question and answer pairs into a valid FAQPage block." },
      { title: "Product pages", text: "Generate name, price, currency, availability and rating markup without a plugin." },
      { title: "Breadcrumb trails", text: "Produce a BreadcrumbList that matches the visible navigation on a page." },
    ],
    faq: [
      { q: "Is my content sent anywhere?", a: "No. The JSON is assembled in your browser from the text you type. Nothing is uploaded, so unpublished copy stays on your machine." },
      { q: "Will this guarantee a rich result?", a: "No tool can promise that. Google decides per result. What this gives you is markup that follows the documented required properties for the type you choose." },
      { q: "How do I write a FAQ or a step list?", a: "Each line becomes one entry in the form `Question? | Answer` for FAQs, or `Step name | Step text` for HowTo steps and `Name | URL` for breadcrumbs." },
      { q: "What happens to fields I leave empty?", a: "They are omitted from the output instead of being emitted as empty strings, which keeps the JSON-LD valid while you are still filling it in." },
      { q: "Can I put several blocks on one page?", a: "Yes. Generate one block per type and paste each into its own script tag, or combine them with @graph if you prefer a single block." },
    ],
    relatedTools: ["meta-tags-generator", "json-formatter", "json-validator", "utm-link-builder", "qrcode", "slug-generator", "json-minify"],
  },

  "utm-link-builder": {
    title: "UTM Link Builder",
    desc: "Compose UTM campaign URLs and generate them in bulk.",
    icon: "🔗",
    category: CATEGORIES.dev,
    stars: 4,
    seoTitle: "UTM Link Builder — Free Campaign URL Maker",
    seoDesc: "Build UTM campaign URLs one at a time or in bulk. Duplicate utm_ parameters are replaced, existing query strings preserved — no upload, runs entirely locally.",
    seoKeywords: [
      "utm link builder online free",
      "campaign url generator",
      "utm_source utm_medium utm_campaign builder",
      "bulk utm generator",
      "google analytics url builder free",
      "utm parameter generator no signup",
      "tag marketing links online",
      "utm content builder",
      "campaign tracking url maker",
      "utm url builder csv export",
      "facebook campaign url builder",
      "free utm generator without login",
    ],
    description:
      "<p>Tag links for campaign reporting without a spreadsheet. Enter the five UTM parameters once, paste one URL or a whole list of paths (one per line), and get tagged links back — as plain text or as CSV that drops straight into a report or a bulk upload.</p>" +
      "<p>The details that usually go wrong are handled for you: existing <code>utm_*</code> parameters are replaced rather than duplicated, every other query parameter keeps its original order, relative paths such as <code>/pricing</code> are accepted and returned unchanged in shape, and values are percent-encoded with <code>%20</code> for spaces instead of the form-style plus sign that some analytics tools misread.</p>" +
      "<p>Optionally append <code>-1</code> … <code>-N</code> to <code>utm_content</code> so a list of links can be attributed individually. Everything runs in your browser — no upload and no sign-in.</p>",
    howToUse: [
      { heading: "Paste your links", text: "Put one base URL or path per line in the left box. Absolute URLs keep their origin; relative paths stay relative." },
      { heading: "Fill the UTM parameters", text: "Enter utm_source, utm_medium and utm_campaign at minimum, plus utm_term or utm_content when you need them." },
      { heading: "Choose the options", text: "Toggle percent-encoding, numbering of utm_content, and CSV output depending on where the links are going." },
      { heading: "Copy the tagged links", text: "The right box holds one tagged URL per line, followed by any warnings about lines that were skipped." },
    ],
    useCases: [
      { title: "Newsletter links", text: "Tag every call to action in a mail with a distinct utm_content value." },
      { title: "Paid campaigns", text: "Build a set of links for one campaign and export them as CSV for the media buyer." },
      { title: "Social posts", text: "Tag multiple posts at once and keep the source and medium consistent." },
    ],
    faq: [
      { q: "Are my links uploaded?", a: "No. The URLs are parsed and rebuilt in your browser tab. Nothing is transmitted and there is no account." },
      { q: "What happens if a URL already has utm parameters?", a: "The old utm_* values are removed and replaced with the ones you entered, so the link never ends up with two utm_source values." },
      { q: "Why are spaces encoded as %20?", a: "Because encodeURIComponent writes %20, while form encoding writes a plus sign. Some analytics and redirect tools do not decode the plus sign the way a browser form does, which silently changes the reported value." },
      { q: "Can I tag relative paths?", a: "Yes. A path such as /pricing or blog/post is accepted and returned without inventing a host, so you can prepend the domain later." },
      { q: "Does it shorten or resolve the links?", a: "No. The builder never shortens links and never follows redirects — it only rewrites the query string, so a URL shortener will still see your tagged destination." },
    ],
    relatedTools: ["meta-tags-generator", "qrcode", "json-ld-generator", "url-encode", "slug-generator", "http-status", "string-statistic"],
  },

  "color-converter": {
    title: "Color Converter",
    desc: "Convert between HEX, RGB, HSL, HSV and CMYK colour values.",
    icon: "🎨",
    category: CATEGORIES.image,
    stars: 5,
    seoTitle: "Color Converter — Free HEX RGB HSL Tool",
    seoDesc: "Convert colors between HEX, RGB, HSL, HSV and CMYK with a live swatch and WCAG contrast readings. Paste any value — no upload, runs entirely in your browser.",
    seoKeywords: [
      "hex to rgb converter",
      "rgb to hex converter online",
      "hsl to hex converter free",
      "cmyk to rgb converter",
      "hsv to rgb converter",
      "color converter with contrast ratio",
      "hex to hsl calculator",
      "rgba converter online",
      "css color converter free",
      "wcag contrast checker hex",
      "color code converter no upload",
      "convert color values online free",
    ],
    description:
      "<p>Paste any colour value and see every common representation at once: HEX (including the 8-digit alpha form), RGB and RGBA, HSL and HSLA, HSV, and CMYK. A swatch fills with the colour you entered so you can sanity-check it, and two extra rows report the WCAG contrast ratio against white and against black.</p>" +
      "<p>Values are converted in floating point and only rounded when they are displayed, so HEX → HSL → HEX returns the value you started with instead of drifting by a unit or two. Alpha is carried through HSL and RGBA output when you supply it.</p>" +
      "<p>The converter accepts hex with three, four, six or eight digits as well as <code>rgb()</code>, <code>rgba()</code>, <code>hsl()</code> and <code>hsla()</code>. Everything runs in your browser — no upload, no account. One honest caveat: the CMYK figures use the simple device-independent formula and are an approximation of print colour, not an ICC profile conversion.</p>",
    howToUse: [
      { heading: "Paste a colour value", text: "Type a hex code such as #3b82f6, or a CSS function such as rgb(59 130 246) or hsl(217 91% 60%)." },
      { heading: "Check the swatch", text: "The preview block fills with the parsed colour so you can confirm it is the value you meant." },
      { heading: "Read every format", text: "HEX, RGB(A), HSL(A), HSV and CMYK appear in the result table, together with the contrast ratios." },
      { heading: "Copy the value you need", text: "Press Copy to take the whole table as text, or Reset to start again with the default colour." },
    ],
    useCases: [
      { title: "Design handoff", text: "Convert a designer's hex value into HSL for a token file without opening a graphics editor." },
      { title: "Accessibility checks", text: "Read the contrast ratio against white and black before choosing a text colour." },
      { title: "Print preparation", text: "Get an approximate CMYK breakdown for a brand colour before talking to a printer." },
    ],
    faq: [
      { q: "Is my colour value uploaded?", a: "No. The conversion is arithmetic in your browser tab. There is no request and no account." },
      { q: "How accurate is the CMYK output?", a: "It is the standard simple formula that assumes a device-independent colour space. A print shop uses ICC profiles for the actual press, so treat these numbers as an approximation." },
      { q: "Does it keep alpha?", a: "Yes. An eight-digit hex value or an rgba()/hsla() input keeps its alpha channel, which is written back into the rgba(), hsla() and hex8 outputs." },
      { q: "Why does HEX → HSL → HEX sometimes look identical?", a: "Because values are only rounded for display and the conversion stays in floating point internally, the round trip is stable. If you copy an HSL value out and paste it back, tiny display rounding may shift it by one unit." },
      { q: "Can it convert named CSS colours like rebeccapurple?", a: "Not currently — named colours need a lookup table. Paste the hex code instead; the browser's own colour picker can give it to you." },
    ],
    relatedTools: ["color-picker", "color-contrast", "gradient-generator", "image-color-palette", "image-color-adjust", "design-studio", "image-border"],
  },

  "px-rem-em-converter": {
    title: "PX to REM Converter",
    desc: "Convert px, rem, em and percent with a custom root font size.",
    icon: "📐",
    category: CATEGORIES.dev,
    stars: 4,
    seoTitle: "PX to REM Converter — Free CSS Unit Tool",
    seoDesc: "Convert px to rem, em and percent with a custom root font size, plus a 0.25rem reference table. Pure arithmetic in your browser — no upload, no sign-up.",
    seoKeywords: [
      "px to rem converter",
      "rem to px calculator",
      "px to em converter online",
      "css unit converter free",
      "root font size calculator",
      "px to percent converter",
      "rem conversion table",
      "em vs rem calculator",
      "responsive css unit converter",
      "convert pixels to rem online",
      "css rem calculator no upload",
      "px rem em percent converter",
    ],
    description:
      "<p>A CSS unit converter that takes the two numbers people forget to specify: the root font size and the parent font size. Enter a value, pick its unit, and get the same length in pixels, rem, em and percent — with a 0.25rem to 4rem reference table computed from your chosen root size.</p>" +
      "<p>rem is relative to the root element (<code>html { font-size }</code>), while em and percent are relative to the parent element's font size. That difference is the source of most responsive typography bugs, so the tool shows both contexts instead of quietly assuming 16px. If your design system uses 10px or 62.5%, set the root field and every row follows.</p>" +
      "<p>It is pure arithmetic in your browser tab: no upload, no account, no network request. Change any field and the table updates immediately.</p>",
    howToUse: [
      { heading: "Enter the value", text: "Type the number you want to convert, for example 24, and choose whether it is px, rem, em or percent." },
      { heading: "Set the root font size", text: "Leave it at 16 for browser defaults, or enter your own html font size such as 10 or 18." },
      { heading: "Set the parent font size", text: "This drives em and percent. Leave it empty to reuse the root size." },
      { heading: "Read or copy the table", text: "All four units appear in the result table, followed by a rem to px reference grid you can copy in one click." },
    ],
    useCases: [
      { title: "Responsive typography", text: "Convert a pixel design to rem while keeping your root scale explicit." },
      { title: "Design tokens", text: "Build a spacing scale in rem from pixel values measured in a mockup." },
      { title: "Debugging em", text: "Work out why an em value is bigger than expected by checking the parent font size." },
    ],
    faq: [
      { q: "Why does the tool ask for a parent font size?", a: "Because em and percent are relative to the parent element, not the root. Without that number the em result would be a guess." },
      { q: "What root font size should I use?", a: "16px is the browser default and the safest choice. If your stylesheet sets html { font-size: 62.5% } then your root is 10px." },
      { q: "Is anything sent to a server?", a: "No. Every row is calculated with plain arithmetic in your browser. There is no upload and no tracking." },
      { q: "How many decimals are shown?", a: "Up to four, with trailing zeros trimmed, so you see 1.5rem rather than 1.5000rem while exact fractions stay precise." },
      { q: "Can I convert from rem to px?", a: "Yes. Choose rem as the unit of your value and the pixel equivalent appears in the first row of the table." },
    ],
    relatedTools: ["css-minifier", "html-formatter", "design-studio", "color-converter", "unit-converter", "gradient-generator"],
  },

  "text-encoding-converter": {
    title: "Text Encoding Converter",
    desc: "Convert text between UTF-8, UTF-16, Base64, Hex and GBK.",
    icon: "🔤",
    category: CATEGORIES.converter,
    stars: 4,
    seoTitle: "Text Encoding Converter — Free UTF-8 GBK",
    seoDesc: "Convert text to hex, base64, UTF-8 or UTF-16 bytes, and decode GBK, Big5, Shift_JIS and EUC-KR. Runs entirely in your browser — no upload, no sign-up needed.",
    seoKeywords: [
      "utf-8 to hex converter",
      "text to base64 converter online",
      "utf-16 encoder decoder",
      "gbk decoder online",
      "hex to text converter free",
      "base64 to text converter",
      "shift_jis decoder online",
      "big5 decoder free",
      "character encoding converter browser",
      "mojibake fix tool",
      "text encoding converter no upload",
      "utf-8 byte converter online",
    ],
    description:
      "<p>Move text between the encodings that actually show up in debugging: UTF-8, UTF-16LE and UTF-16BE bytes, hex dumps and base64. Pick how the input is written, pick how it should come out, and the converter does the byte-level work in between.</p>" +
      "<p>The important limitation is stated up front rather than buried here: browsers ship <em>decoders</em> for GBK, GB18030, Big5, Shift_JIS and EUC-KR, but <em>no encoders</em> — so you can read bytes stored in GBK and see the characters, while writing text <em>to</em> GBK is refused with an explanation instead of silently producing UTF-8. UTF-16 encoding is implemented by hand because TextEncoder only covers UTF-8.</p>" +
      "<p>There is also a garbled-text panel: paste mojibake (Ã©, 锟斤拷 and friends) and the tool re-decodes it with the most likely encodings, showing up to three candidates. All of it happens in your browser tab — no upload, no round trip.</p>",
    howToUse: [
      { heading: "Choose the input format", text: "Pick Text, Hex bytes or Base64 depending on what you are pasting into the left box." },
      { heading: "Choose the output format", text: "Pick how the result should be written. Text to hex and hex to text are the two most used directions." },
      { heading: "Select the character encoding", text: "UTF-8 and UTF-16 work both ways. GBK, GB18030, Big5, Shift_JIS, EUC-KR and Windows-1252 are decode only." },
      { heading: "Convert or diagnose", text: "The output panel updates as you type. For garbled text, paste it into the diagnosis field and press Try to repair it." },
    ],
    useCases: [
      { title: "Reading hex dumps", text: "Paste bytes from a log or a database column and decode them into readable text." },
      { title: "Preparing byte strings", text: "Turn a string into UTF-16BE bytes for a protocol that expects them." },
      { title: "Fixing mojibake", text: "Work out whether garbled text was originally UTF-8, GBK, Big5 or Shift_JIS." },
    ],
    faq: [
      { q: "Can this tool encode text to GBK?", a: "No. The browser Encoding Standard provides decoders for GBK, GB18030, Big5, Shift_JIS and EUC-KR but no encoders, so writing GBK bytes would need a mapping table the browser does not ship. You can decode GBK bytes into text here, and the tool explains the limit when you try to encode to it." },
      { q: "Why does the GBK option say decode only?", a: "Because it is. Selecting GBK is valid when the input is hex or base64 bytes being turned into text. If the output would require encoding, you get a readable message instead of wrong bytes." },
      { q: "Is my text uploaded?", a: "No. Encoding and decoding use the browser's own TextEncoder and TextDecoder plus local arithmetic. Nothing leaves the page." },
      { q: "How does the mojibake repair work?", a: "It re-interprets the visible characters as raw bytes and tries the most common decodings (UTF-8, GBK, GB18030, Big5, Shift_JIS), then shows up to three results that differ from your input. It is a heuristic — the original bytes are gone, so you choose the candidate that reads correctly." },
      { q: "Why are spaces %20 in some conversions?", a: "They are not, in this tool: percent-encoding belongs to URL building, not to character encodings. Hex and base64 output never contain percent signs." },
    ],
    relatedTools: ["base64", "text-formatter", "unicode", "url-encode", "byte-converter", "html-escape", "base32"],
  },

  "extract-pdf-tables": {
    title: "Extract PDF Tables",
    desc: "Pull tables out of a PDF and export them as CSV.",
    icon: "📊",
    category: CATEGORIES.converter,
    seoTitle: "Extract PDF Tables — Free PDF to CSV Tool",
    seoDesc: "Extract tables from a PDF and export them as CSV, previewed page by page. Layout heuristics run here in your browser — no upload, and no sign-up needed.",
    seoKeywords: [
      "extract tables from pdf to csv",
      "pdf table to excel converter",
      "pdf table extractor online free",
      "convert pdf table to csv",
      "pdf table reader no upload",
      "copy table from pdf online",
      "pdf to csv table extractor",
      "extract data from pdf table",
      "pdf table export free tool",
      "pdf table preview page by page",
      "free pdf table converter browser",
      "pdf tabular data extractor",
    ],
    description:
      "<p>Drop a PDF and this tool reads its text layer, groups the text into lines and columns, and offers you each detected table as a CSV export. You can preview every table first, tick the ones you want, and download them individually or as one combined file.</p>" +
      "<p>Being straight about how it works: the detection is layout heuristics, not table recognition. Text is clustered into rows by its vertical position, split into cells by horizontal gaps, and aligned into columns. That handles the ordinary exported report or statement very well. Ruled-line boxes with merged cells, nested tables and multi-line cells will come out imperfectly — check the preview before you trust the CSV.</p>" +
      "<p>Scanned PDFs are handled honestly too: if a page has no text layer at all, the tool tells you it is an image-only document and stops, because there is no OCR here and an empty table would be worse than a clear message.</p>",
    howToUse: [
      { heading: "Drop your PDF", text: "Drag the file in or pick it from disk. It stays on this device — the text layer is read with pdf.js and nothing is uploaded." },
      { heading: "Wait for the page scan", text: "Progress is shown per page. Each page is turned into rows, cells and columns and the candidates appear below." },
      { heading: "Preview and pick tables", text: "Each candidate shows its page number, dimensions and the first rows. Untick anything that is not a table." },
      { heading: "Export CSV", text: "Download one table at a time, or export all selected tables into a single CSV file labelled by page." },
    ],
    useCases: [
      { title: "Statements and invoices", text: "Get line items out of a bank statement or invoice into a spreadsheet without retyping." },
      { title: "Research tables", text: "Pull a results table from a PDF paper into CSV for analysis." },
      { title: "Report migration", text: "Move tabular data from archived PDFs into a database import." },
    ],
    faq: [
      { q: "Is my PDF uploaded?", a: "No. The file is read with pdf.js inside this browser tab. Nothing is transmitted, which matters for statements and contracts." },
      { q: "How accurate is the table detection?", a: "It depends on the PDF. Tables exported from Excel or a CMS come out well because their columns line up. Ruled boxes with merged cells, spanning headers and nested tables will be approximate." },
      { q: "Why do I get an error about a text layer?", a: "A scanned page is an image: there is no text to read. This tool does not run OCR, so it says so instead of handing you an empty table." },
      { q: "Can I extract a table from just part of the document?", a: "Read the candidate list: one candidate is produced per page that looks tabular, and you choose which ones to export. Pages without a tabular layout produce no candidate." },
      { q: "What is the file size limit?", a: "100 MB per PDF. Above that the file is rejected before reading, with a message telling you the size and the limit." },
    ],
    relatedTools: ["pdf-workbench", "pdf-tools", "csv-studio", "csv-to-json", "merge-csv-files", "join-csv-files", "image-info"],
  },

  "pdf-to-markdown-converter": {
    title: "PDF to Markdown",
    desc: "Convert the text layer of a PDF into clean Markdown.",
    icon: "📝",
    category: CATEGORIES.converter,
    seoTitle: "PDF to Markdown — Free Online Converter",
    seoDesc: "Convert the text layer of a PDF into clean Markdown with headings, lists and tables. Runs entirely in your browser — free, no upload and no sign-up needed.",
    seoKeywords: [
      "pdf to markdown converter",
      "convert pdf to md online",
      "pdf to markdown free no upload",
      "pdf text to markdown",
      "pdf to md converter browser",
      "extract markdown from pdf",
      "pdf headings to markdown",
      "pdf to markdown with tables",
      "documentation from pdf online",
      "pdf to markdown no signup",
      "convert technical pdf to md",
      "free pdf markdown converter",
    ],
    description:
      "<p>Turn a PDF into Markdown you can actually edit. Drop the file and the text layer is rebuilt into headings, paragraphs, bullet lists, numbered lists and — where a page looks tabular — pipe tables. A summary tells you how many pages were read and how many headings, list items and tables were produced.</p>" +
      "<p>Heading levels are inferred from font height relative to the document's median body text: much larger becomes <code>#</code>, then <code>##</code>, then <code>###</code>. Paragraphs are merged when their line gap is small and split when it is wide. That is a good first pass for reports, documentation and exported notes, and it is a heuristic — it does not read the PDF's structure tree, so a document that styles headings with bold instead of a bigger size will come through as plain paragraphs.</p>" +
      "<p>Scanned documents have no text layer, and this tool says so rather than producing an empty file. Everything runs in your browser — the PDF never leaves the device.</p>",
    howToUse: [
      { heading: "Drop your PDF", text: "Pick a PDF up to 100 MB. Reading happens locally with the bundled pdf.js worker." },
      { heading: "Let it rebuild the text", text: "Progress is shown per page. Each page becomes a block of Markdown, separated by a horizontal rule." },
      { heading: "Check the structure", text: "The summary lists headings, list items and tables. Look over the heading levels — they come from font size." },
      { heading: "Copy or download", text: "Copy the Markdown to your clipboard or download it as a .md file ready for your docs folder." },
    ],
    useCases: [
      { title: "Docs migration", text: "Move a PDF spec or manual into a Markdown-based documentation site." },
      { title: "Note taking", text: "Convert a paper or report into text you can quote and restructure." },
      { title: "AI-ready text", text: "Get clean Markdown for a knowledge base without uploading the source document." },
    ],
    faq: [
      { q: "Is the PDF uploaded anywhere?", a: "No. The text layer is read with pdf.js inside your browser and converted in memory. The file never leaves the device." },
      { q: "How are heading levels decided?", a: "By font size relative to the document's median body text: about 1.8× or more becomes #, 1.45× becomes ##, 1.15× becomes ###. It is a heuristic, not a read of the PDF outline." },
      { q: "What happens to tables?", a: "When a page's text lines up as a table with at least three rows, it is written as a pipe table so the columns survive. Otherwise the page is treated as prose." },
      { q: "Are images or code blocks preserved?", a: "No. This works from the text layer only, so embedded images are skipped and code blocks are not detected — indentation becomes ordinary text." },
      { q: "Why is the output empty for my file?", a: "The tool would have refused it: a page with no text layer is a scanned image, and there is no OCR here. You get a message explaining that instead of an empty document." },
    ],
    relatedTools: ["pdf-workbench", "markdown", "content-studio", "text-formatter", "pdf-tools", "extract-pdf-tables", "html-formatter"],
  },

  "merge-csv-files": {
    title: "Merge CSV Files",
    desc: "Merge several CSV files by matching their header rows.",
    icon: "🧷",
    category: CATEGORIES.converter,
    seoTitle: "Merge CSV Files — Free Online Merger",
    seoDesc: "Merge several CSV files into one by matching header names instead of column order. Duplicate and missing columns are reported — no upload, runs in your browser.",
    seoKeywords: [
      "merge csv files online free",
      "combine csv files into one",
      "append csv files together",
      "concatenate csv files online",
      "merge csv by header name",
      "join multiple csv into one file",
      "csv merger no upload",
      "combine csv exports free",
      "union csv columns online",
      "merge csv with different column order",
      "csv append tool browser",
      "free csv file merger",
    ],
    description:
      "<p>Drop several CSV files and get one combined file back. The important detail is that rows are aligned by <em>header name</em>, not by column position — so when one export has an extra column in the middle, or the columns come out in a different order, the values still land under the right heading instead of silently shifting into the wrong column.</p>" +
      "<p>Columns that only appear in some files are reported in a warning list, which is usually the real answer to &quot;why is this column empty?&quot; in a merged file. You can also add a <code>__source_file</code> column so each row records which file it came from — handy when merging monthly exports.</p>" +
      "<p>Parsing is done with the same RFC 4180 parser the CSV Studio tool uses, in your browser: no upload, no account, and a per-file limit of 50 MB with up to 20 files at once.</p>",
    howToUse: [
      { heading: "Drop your CSV files", text: "Select or drag up to 20 files. They are read one at a time on this device." },
      { heading: "Check the header union", text: "The summary lists every column in the output and how many rows were produced from how many files." },
      { heading: "Read the warnings", text: "Any file missing a column that other files have is named, along with the columns it lacks." },
      { heading: "Download the merge", text: "Export the combined CSV, optionally with a __source_file column added to every row." },
    ],
    useCases: [
      { title: "Monthly exports", text: "Concatenate twelve monthly CSVs into one annual file, with the source file recorded per row." },
      { title: "Team consolidation", text: "Merge files from several people when the column order differs between exports." },
      { title: "Pre-processing", text: "Build one file for a pivot table or import job instead of loading a dozen." },
    ],
    faq: [
      { q: "Are my files uploaded?", a: "No. Each file is read with the local text reader and parsed in your browser. Nothing is transmitted." },
      { q: "What if my files have different columns?", a: "The output uses the union of all headers. Missing cells stay empty, and a warning names the files that lack a column so you know what the blanks mean." },
      { q: "How is the delimiter decided?", a: "Per file, by counting candidates in the first line — comma, semicolon, tab and pipe. A file exported with semicolons in a European locale therefore still parses correctly." },
      { q: "Can I keep track of which row came from which file?", a: "Yes. Tick the __source_file option and a first column with the original file name is added to every row." },
      { q: "What are the limits?", a: "Up to 20 files, 50 MB each. Files above the limit are skipped before reading and the reason is shown in the file list." },
    ],
    relatedTools: ["csv-studio", "csv-to-json", "join-csv-files", "transpose-csv", "insert-csv-column", "change-csv-separator", "csv-to-tsv", "extract-pdf-tables"],
  },

  "join-csv-files": {
    title: "Join CSV Files",
    desc: "Join two CSV files on a shared key column.",
    icon: "🔩",
    category: CATEGORIES.converter,
    seoTitle: "Join CSV Files — Free Column Join Tool",
    seoDesc: "Join two CSV files on a shared key with inner, left, right or full joins. Duplicate keys are reported, not hidden — no upload, runs locally in your browser.",
    seoKeywords: [
      "join two csv files online",
      "csv join on key column",
      "merge csv files on common column",
      "csv left join tool",
      "vlookup for csv online free",
      "csv inner join browser",
      "combine csv by id column",
      "csv lookup merge online",
      "full outer join csv",
      "join csv no upload",
      "csv join duplicate keys",
      "free csv join tool",
    ],
    description:
      "<p>Pick two CSV files, choose the key column on each side and join them. Inner, left, right and full joins are all available, along with a case-sensitivity switch for keys that were typed with mixed casing.</p>" +
      "<p>Duplicate keys are the reason joins go wrong, so they are never hidden: the tool counts duplicate key values on both sides and reports them, and you choose whether to take the first match, take every match (a cartesian product) or stop with an error. The result also reports how many rows matched and how many were left unmatched on each side, so a suspiciously small or large output makes sense immediately.</p>" +
      "<p>The join runs in memory in your browser with the same CSV parser as CSV Studio — no upload, no account, no database round trip.</p>",
    howToUse: [
      { heading: "Drop two CSV files", text: "The first file becomes the left side, the second the right side. Both must have a header row." },
      { heading: "Pick the key columns", text: "Choose the column that identifies a row in each file. The dropdowns are filled from each file's headers." },
      { heading: "Choose the join and strategy", text: "Select inner, left, right or full, decide whether keys are case sensitive, and pick what to do about duplicate keys." },
      { heading: "Check the counts and download", text: "The summary reports matched and unmatched rows per side. Preview the first rows, then download joined.csv." },
    ],
    useCases: [
      { title: "Enriching a list", text: "Add customer details to an order list using a shared customer id." },
      { title: "Reconciliation", text: "Left join an invoice export onto a payment export to find what is unpaid." },
      { title: "Data clean-up", text: "Full join two lists to see which rows exist only on one side." },
    ],
    faq: [
      { q: "Is any data uploaded?", a: "No. Both files are read and joined in memory in your browser. Nothing is sent anywhere." },
      { q: "What happens when a key appears more than once?", a: "The tool counts the duplicates on both sides and reports them. With the default strategy every match is emitted, which can multiply rows; switch to first match or stop-with-error if that is not what you want." },
      { q: "Do the key columns get duplicated in the output?", a: "No. The right-side key column is dropped when the left side already has it, and any other column name that exists on both sides gets a _right suffix." },
      { q: "Can I join on more than one column?", a: "Yes. Type a comma-separated list of column names in both key fields, for example country,year — the lists must be the same length and in the same order." },
      { q: "Why did nothing match?", a: "Usually a casing or whitespace difference, or the wrong key column. Try turning on case-sensitive off (the default), check for padding in the key column, and confirm the column names in each file." },
    ],
    relatedTools: ["csv-studio", "merge-csv-files", "transpose-csv", "csv-rows-to-columns", "swap-csv-columns", "find-incomplete-csv", "csv-to-json"],
  },

  "json-repair": {
    title: "JSON Repair",
    desc: "Repair broken JSON — trailing commas, quotes, truncation.",
    icon: "🩹",
    category: CATEGORIES.json,
    seoTitle: "JSON Repair — Free Online JSON Fixer",
    seoDesc: "Fix broken JSON: comments, single quotes, unquoted keys, trailing commas, Python literals and truncated tails. Every change is listed — no upload needed.",
    seoKeywords: [
      "json repair online free",
      "fix broken json",
      "json validator and fixer",
      "remove trailing commas json",
      "convert single quotes to json",
      "unquoted keys json fix",
      "json with comments fixer",
      "repair truncated json",
      "json syntax fixer browser",
      "fix json online no upload",
      "jsonp to json converter",
      "python dict to json converter",
    ],
    description:
      "<p>Paste JSON that does not parse and this tool fixes the usual suspects: <code>//</code> and <code>/* */</code> comments, single-quoted strings, smart quotes, unquoted object keys, trailing commas, Python literals such as True/False/None, raw newlines inside strings, a JSONP wrapper, and a document that was cut off mid-structure.</p>" +
      "<p>Nothing happens behind your back — every repair is listed with the line it happened on, so you can see exactly what was changed and reproduce it by hand. Key order and values are never modified, and the output is only shown as repaired when it actually parses; otherwise the parse error is reported with its position.</p>" +
      "<p>The fixer runs entirely in your browser. Log lines and payloads are often sensitive, so nothing is uploaded and there is no account.</p>",
    howToUse: [
      { heading: "Paste the broken JSON", text: "Drop the malformed document into the left box — configuration files, log lines and API responses all work." },
      { heading: "Read the repair log", text: "Under the boxes you see every change that was made, with a line number for each." },
      { heading: "Check the repaired output", text: "The right box shows the repaired document, pretty-printed with two-space indentation once it parses." },
      { heading: "Copy or download", text: "Copy the result or download it as repaired.json. Fix anything the log could not reason about by hand." },
    ],
    useCases: [
      { title: "Config files", text: "Turn a JSONC config with comments into valid JSON for a tool that refuses comments." },
      { title: "Copied code", text: "Fix a Python dict or a single-quoted JavaScript object so it can be parsed as JSON." },
      { title: "Truncated payloads", text: "Close a response that was cut off in a log so you can inspect the prefix." },
    ],
    faq: [
      { q: "Is my data uploaded?", a: "No. The repair pass is a character scanner running in your browser tab. There is no request and no account." },
      { q: "Does it change my values?", a: "No. Only syntax is touched: delimiters, quotes, comments, literal keywords and missing closers. Key order and value text stay exactly as written." },
      { q: "What if it still does not parse?", a: "You get the parser's message with the position where it failed, plus the repaired text so far. Usually that means a structural problem, such as a missing comma between two values, which is not safe to guess." },
      { q: "Can it fix missing commas?", a: "No. Deciding where a comma belongs between two values is guesswork and can silently merge two fields, so the tool leaves that to you." },
      { q: "Does it handle JSONP?", a: "Yes. A wrapper such as callback({...}); is detected and removed. A Facebook-style while(1); prefix is stripped as well." },
    ],
    relatedTools: ["json-studio", "json-validator", "json-formatter", "json-minify", "json-schema-validator", "json-to-typescript-zod", "json-comparison", "escape-json"],
  },

  "screen-recorder": {
    title: "Screen Recorder",
    desc: "Record your screen or a tab in the browser and save it.",
    icon: "🎥",
    category: CATEGORIES.converter,
    seoTitle: "Screen Recorder — Free Online Recording",
    seoDesc: "Record your screen, a window or a tab and save the clip as MP4 or WebM. No extension, no account — runs in your browser, file stays on your own device.",
    seoKeywords: [
      "screen recorder online free",
      "record screen in browser",
      "browser tab recorder no install",
      "free screen recording no watermark",
      "record screen and download mp4",
      "webm screen recorder online",
      "record a browser tab free",
      "online screen capture video",
      "screen recording without extension",
      "free screen recorder no signup",
      "record tutorial video online",
      "browser screen recorder privacy",
    ],
    description:
      "<p>Record your whole screen, a single application window or just one browser tab, straight from the page. There is nothing to install and no extension to trust: the browser's own screen-sharing picker asks you which surface to capture, and MediaRecorder encodes the result.</p>" +
      "<p>You get pause and resume while recording, a running timer and live size estimate, and a download button the moment you stop. The container is whatever your browser can actually encode — MP4 (H.264) in Safari, WebM (VP9 or VP8) in Chrome and Firefox. The tool probes for a supported type instead of pretending to transcode, because honest output beats a 31 MB encoder download.</p>" +
      "<p>The clip is assembled in this tab's memory and saved straight to your device. Nothing is uploaded, and every track is stopped when you press Stop so the browser's sharing indicator disappears. A reminder appears after five minutes to stop and save, since a long recording lives in memory until you do.</p>",
    howToUse: [
      { heading: "Read the note, then start", text: "Press Choose what to record. Nothing is captured before that click — the browser's sharing picker appears only then." },
      { heading: "Pick a screen, window or tab", text: "Choose the surface in the browser dialog. You can change your mind from the browser bar at any time, which ends the stream." },
      { heading: "Record", text: "Press Start recording, and use Pause or Resume as needed. The timer and current file size update while it runs." },
      { heading: "Stop and download", text: "Press Stop recording, then Download to save the file. Press Stop and release to free the capture device." },
    ],
    useCases: [
      { title: "Bug reports", text: "Record the exact steps that reproduce a problem instead of describing them." },
      { title: "Short tutorials", text: "Capture a browser tab for a quick walkthrough without installing screen-recording software." },
      { title: "Privacy-sensitive demos", text: "Record a client's screen without uploading anything to a third-party service." },
    ],
    faq: [
      { q: "Is my recording uploaded?", a: "No. MediaRecorder writes the clip into this tab's memory and the download button saves it directly to your device. Nothing is transmitted." },
      { q: "Why is my file WebM and not MP4?", a: "Because that is what the browser can encode. Chrome and Firefox record WebM; Safari records MP4. The tool picks the first type the browser reports as supported rather than transcoding afterwards." },
      { q: "Can I record system audio?", a: "Only if your browser offers it in the sharing picker. Tab audio can be captured when you share a tab; system-wide audio depends on the operating system and is often not available." },
      { q: "Does the browser indicator light stay on after I stop?", a: "No. Pressing Stop and release calls track.stop() on every track, and unmounting the tool does the same, so the sharing indicator goes away." },
      { q: "How long can I record?", a: "There is no hard limit, but the clip lives in memory until you download it, so a very long recording can exhaust the tab. After five minutes the tool reminds you to stop and save." },
    ],
    relatedTools: ["video-studio", "video-compress", "audio-studio", "webcam-test", "stopwatch", "countdown"],
  },

  "webcam-test": {
    title: "Webcam Test",
    desc: "Check your camera and microphone and switch devices.",
    icon: "📷",
    category: CATEGORIES.utility,
    seoTitle: "Webcam Test — Free Camera & Mic Check",
    seoDesc: "Test your webcam and microphone in the browser: live preview, real resolution, frame rate, mic level and device switching. No upload, no account needed.",
    seoKeywords: [
      "webcam test online free",
      "test camera in browser",
      "mic test and camera check",
      "webcam resolution checker",
      "online camera test no install",
      "microphone level meter online",
      "test my webcam before a call",
      "camera not working test",
      "check camera frame rate",
      "switch camera device browser",
      "webcam test without flash",
      "free camera and mic tester",
    ],
    description:
      "<p>Before a call, a recording or an interview, check that the hardware actually works. This page shows a live camera preview, the real capture resolution and frame rate reported by the video track, the cameras and microphones it can see, and a microphone level meter that moves with your voice.</p>" +
      "<p>You can switch between cameras and microphones from the dropdowns while the preview is running, which makes it easy to find which device is the right one without digging through operating system settings. If a permission was blocked, the page explains what happened and offers a retry, along with where to re-enable it in the browser and in macOS privacy settings.</p>" +
      "<p>Nothing is recorded, stored or uploaded — the preview lives in this tab only. Pressing Stop and release stops every track, so the camera light goes out.</p>",
    howToUse: [
      { heading: "Read the note, then allow access", text: "Press Allow camera and microphone. The browser prompt appears only after that click." },
      { heading: "Check the preview", text: "A live picture appears with the resolution and frame rate the device actually provides — not the values requested." },
      { heading: "Switch devices if needed", text: "Use the Camera and Microphone dropdowns to try another input. The preview restarts on the new device." },
      { heading: "Speak and watch the meter", text: "The microphone level bar should move with your voice. Press Stop and release when you are done." },
    ],
    useCases: [
      { title: "Pre-call checks", text: "Confirm the camera works and the right microphone is selected before joining a meeting." },
      { title: "Debugging a black preview", text: "See whether the device is missing, blocked or simply the wrong one selected." },
      { title: "Comparing cameras", text: "Switch between two webcams to decide which looks better in the same lighting." },
    ],
    faq: [
      { q: "Is my camera feed recorded or uploaded?", a: "No. The preview is drawn straight from the local stream into a video element. No frames are uploaded, recorded or saved." },
      { q: "Why is the permission prompt not appearing?", a: "The prompt is only requested after you click the button, never on page load. If it was blocked earlier, the browser remembers that — reset the permission from the padlock in the address bar and press Try again." },
      { q: "How do I know the microphone works?", a: "Speak and watch the level meter. If the bar does not move while the audio track exists, the operating system may be sending a muted input — check your sound settings." },
      { q: "Why does the resolution not match what I asked for?", a: "The readout comes from track.getSettings(), which reports the real capture size. Many webcams negotiate down to 640×480 when the page requests something they do not support." },
      { q: "Does the camera light go out?", a: "Yes. Pressing Stop and release calls track.stop() on every track, and leaving the page does the same, so the hardware is released." },
    ],
    relatedTools: ["screen-recorder", "audio-studio", "image-crop", "image-resize", "stopwatch"],
  },

  "email-validator": {
    title: "Email Validator",
    desc: "Validate email addresses one at a time or in bulk.",
    icon: "📧",
    category: CATEGORIES.text,
    seoTitle: "Email Validator — Free Online Email Check",
    seoDesc: "Validate email addresses in bulk with typo suggestions for common domains, and export a CSV report. Syntax only, no network requests — no upload needed.",
    seoKeywords: [
      "email validator online free",
      "bulk email checker",
      "validate email address syntax",
      "email format checker csv export",
      "check email list online",
      "email typo suggester",
      "invalid email finder free",
      "email address validation no upload",
      "clean email list online",
      "validate emails from csv",
      "email syntax checker browser",
      "free email verifier syntax",
    ],
    description:
      "<p>Paste a list of email addresses — separated by newlines, commas or semicolons — and get a per-address verdict. Duplicates are removed case-insensitively and counted, and addresses with a mistyped well-known domain (gmial.com, hotmial.com, 163.con and so on) come back with a suggested correction.</p>" +
      "<p>The checks follow the practical subset of RFC 5322 that real providers accept: the part before the @ must be at most 64 characters with no leading, trailing or doubled dots and only allowed characters; the domain must use valid LDH labels, at most 253 characters, with a plausible top-level domain or a bracketed IP literal. The report is CSV with the columns email, valid, reason and suggestion, ready for a spreadsheet.</p>" +
      "<p>Being clear about the limit: this is a syntax check with no network involvement at all. There is no MX lookup, no SMTP probe and no verification email, so a passing address still might not exist. That trade is deliberate — your list never leaves the browser.</p>",
    howToUse: [
      { heading: "Paste your addresses", text: "Drop in a column from a spreadsheet or a list from a document — one per line, or separated by commas or semicolons." },
      { heading: "Read the report", text: "The CSV on the right marks each unique address valid or not, with the exact reason when it fails." },
      { heading: "Act on the suggestions", text: "Addresses flagged as valid but suspicious carry a correction for the domain, so you can fix an obvious typo before sending." },
      { heading: "Download the CSV", text: "Export the report to keep a record of which rows were rejected and why." },
    ],
    useCases: [
      { title: "Cleaning a mailing list", text: "Find the entries that will hard-bounce on format alone before an import." },
      { title: "Form QA", text: "Check sample addresses against the same rules your signup form should enforce." },
      { title: "Bulk data entry", text: "Validate a pasted column from a spreadsheet without uploading customer data." },
    ],
    faq: [
      { q: "Does this check whether the mailbox exists?", a: "No. There is no MX lookup, no SMTP connection and no verification email, and no network request of any kind is made. A valid result means the syntax is plausible, nothing more." },
      { q: "Why is my list not uploaded?", a: "Because it does not need to be — the checks run in your browser. Keeping it local also means customer data never touches a third-party email verification service." },
      { q: "What makes an address invalid?", a: "Missing or repeated @ signs, more than 64 characters before the @, leading or trailing dots, doubled dots, disallowed characters, domain labels that are too long or contain invalid characters, or a top-level domain that is not plausible." },
      { q: "How does the typo suggestion work?", a: "A small built-in table maps around forty commonly mistyped domains (gmial.com, hotmial.com, 163.con, yaho.com and friends) to the correct spelling. It never guesses beyond that table." },
      { q: "Can it read a CSV file?", a: "Paste the column in: addresses separated by newlines, commas or semicolons are all accepted, and the tool de-duplicates them case-insensitively before checking." },
    ],
    relatedTools: ["text-formatter", "string-statistic", "case-converter", "remove-duplicate-lines", "sort-lines", "diff", "extract-substring"],
  },

  "tip-calculator": {
    title: "Tip Calculator",
    desc: "Split a bill, add a tip and see the per-person total.",
    icon: "🧾",
    category: CATEGORIES.utility,
    seoTitle: "Tip Calculator — Free Bill Split Tool",
    seoDesc: "Split a bill with tip, see the tip amount, the total and the exact per-person share, with optional rounding up. Free, instant, and runs in your browser only.",
    seoKeywords: [
      "tip calculator online free",
      "split bill with tip",
      "bill splitter calculator",
      "how much to tip calculator",
      "per person tip calculator",
      "split restaurant bill",
      "tip percentage calculator free",
      "group bill splitter online",
      "round up tip calculator",
      "tip and total calculator browser",
      "calculate split bill no signup",
      "free tip splitting tool",
    ],
    description:
      "<p>Enter the bill, choose a tip percentage and set how many people are splitting it. You get the tip amount, the total with tip, and the exact share per person — plus a count of what you would actually collect if you round the per-person share up to the next whole unit, which is how group bills are settled in practice.</p>" +
      "<p>Amounts are shown without a currency symbol because the calculator does not know your locale, and everything updates as you type. The arithmetic comes from the same tipSplit helper the Calculators tool uses, so the two pages always agree to the cent.</p>" +
      "<p>Nothing is sent anywhere: the calculation is three multiplications in your browser. No account, no upload, no tracking.</p>",
    howToUse: [
      { heading: "Enter the bill amount", text: "Type the total from the receipt, before tip. Two decimals work fine." },
      { heading: "Pick a tip percentage", text: "Choose from 0, 10, 15, 18, 20 or 25 percent — or pick no tip if service is already included." },
      { heading: "Set the head count", text: "Enter how many people are splitting. The per-person share updates immediately." },
      { heading: "Round up if you want", text: "Switch the rounding option to ceil the per-person share and see the total you would really collect." },
    ],
    useCases: [
      { title: "Restaurant bills", text: "Work out each person's share of a meal without arguing over the arithmetic." },
      { title: "Group trips", text: "Split a shared expense with a tip included and round to a whole unit per person." },
      { title: "Checking a receipt", text: "Verify the tip line the till printed by entering the bill and percentage." },
    ],
    faq: [
      { q: "Is my bill amount saved anywhere?", a: "No. The numbers stay in this browser tab and are discarded when you close it. There is no request and no account." },
      { q: "Why is there no currency symbol?", a: "The calculator does not know your locale, so it shows plain numbers rather than guessing the wrong symbol. Use the same currency as your receipt." },
      { q: "How does the rounding option work?", a: "It rounds the per-person share up to the next whole unit and shows the total you would collect, so you can decide whether to leave the difference as an extra tip." },
      { q: "Can I split a bill unevenly?", a: "Not with a single percentage. For uneven splits, calculate the per-person share here and adjust from that starting point." },
      { q: "Does it handle a service charge already on the bill?", a: "Yes — choose 0% tip to see the plain total, then add only what you want on top." },
    ],
    relatedTools: ["calculators", "percentage-calculator", "unit-converter", "counter", "random-number-generator", "sum"],
  },

  "photo-collage-maker": {
    title: "Photo Collage Maker",
    desc: "Combine several photos into one collage layout.",
    icon: "🖼️",
    category: CATEGORIES.image,
    seoTitle: "Photo Collage Maker — Free Online Collage",
    seoDesc: "Combine up to 12 photos into a grid collage with custom spacing, corner radius and background, then export a PNG. No upload, everything on your device.",
    seoKeywords: [
      "photo collage maker online free",
      "combine photos into one image",
      "collage maker no watermark",
      "grid collage generator free",
      "merge multiple photos online",
      "photo grid maker browser",
      "collage png export free",
      "make a collage without app",
      "photo combiner no upload",
      "square collage for social media",
      "free collage tool no signup",
      "join photos together online",
    ],
    description:
      "<p>Drop up to twelve photos onto a grid and export the result as a PNG. Presets cover two, three, four, five, six and nine photos, and you can adjust the spacing between cells, the corner radius and the background colour. Output sizes include square 1080 × 1080 for social posts, 3:2 and 16:9.</p>" +
      "<p>Every photo is cropped to fill its cell the way CSS <code>object-fit: cover</code> does, so images keep their proportions instead of being squashed. Use the little arrows next to each file name to reorder the pictures, and export at 1× or 2× resolution for a sharper file.</p>" +
      "<p>All decoding and drawing happens on your device with the canvas API — the photos are never uploaded and nothing is copied to a server. The files are read with File.arrayBuffer(), drawn with createImageBitmap when the format is supported, and their memory is released when you reset or leave the page.</p>",
    howToUse: [
      { heading: "Add your photos", text: "Pick up to twelve images (30 MB each). They decode locally and the first one fills the grid immediately." },
      { heading: "Choose a layout and size", text: "Pick a grid preset and an output size — 1200 × 800, a square, 1080 × 1080 or 16:9." },
      { heading: "Adjust spacing and radius", text: "Use the sliders for the gap between cells and the corner radius, and set the background colour that shows through the gaps." },
      { heading: "Export the PNG", text: "Choose 1× or 2× and press Export PNG. The file is generated from the canvas on your device." },
    ],
    useCases: [
      { title: "Social media posts", text: "Build a square 1080 × 1080 grid of product photos in a couple of clicks." },
      { title: "Trip summaries", text: "Combine a handful of holiday photos into a single image for a chat or a card." },
      { title: "Before and after", text: "Put two versions of the same shot side by side with a clean gutter between them." },
    ],
    faq: [
      { q: "Are my photos uploaded?", a: "No. Every file is decoded into this tab with File.arrayBuffer() and drawn onto a canvas here. Nothing is transmitted." },
      { q: "What happens to photos that are not the same shape as the cell?", a: "They are cropped to fill the cell while keeping their proportions — the same behaviour as object-fit: cover — so nothing gets stretched." },
      { q: "What is the resolution of the exported PNG?", a: "The canvas size you chose, or double that if you pick 2× on the export. A 1200 × 800 collage exported at 2× is a 2400 × 1600 PNG." },
      { q: "Why does a photo fail to load?", a: "Some formats cannot be decoded by the browser at all, and files above 30 MB are rejected before reading. The message next to the file picker tells you which photo was skipped and why." },
      { q: "Does it remember my photos?", a: "No. The images live in memory only and are released when you press Reset or leave the page. Nothing is written to storage." },
    ],
    relatedTools: ["image-resize", "image-crop", "image-split", "image-border", "batch-image", "image-convert", "image-compress", "find-duplicates"],
  },

  // ==================== InBrowser B2 maths (2026-12) ====================
  "box-plot-maker": {
    title: "Box Plot Maker",
    desc: "Turn a list of numbers into a box-and-whisker plot you can print.",
    icon: "📦",
    category: CATEGORIES.generator,
    seoTitle: "Box Plot Maker — Free Online Box Chart",
    seoDesc: "Turn a list of numbers into a box-and-whisker plot with quartiles, Tukey whiskers and outliers. Runs in your browser — no upload, no sign-up required.",
    seoKeywords: [
      "box plot maker online free",
      "box and whisker plot generator",
      "create box plot from data",
      "quartile calculator with chart",
      "printable box plot pdf",
      "five number summary chart",
      "tukey outlier chart generator",
      "boxplot maker no excel",
      "interquartile range chart",
      "free box plot template",
      "box plot svg download",
      "statistics chart maker browser",
    ],
    description:
      "<p>Paste a column of numbers and get a box-and-whisker plot you can download as SVG or send straight to the printer. The chart shows the box from the first to the third quartile, the median as a heavy line, whiskers out to the last point inside the Tukey fences, and a hollow ring for every outlier that falls beyond them.</p>" +
      "<p>Underneath the chart the five-number summary is printed in full: minimum, Q1, median, Q3, maximum, the interquartile range, both fences, the mean and the standard deviation. Quantiles use linear interpolation between order statistics — the same rule as Excel QUARTILE.INC — so the numbers agree with a spreadsheet you already trust.</p>" +
      "<p>The whole plot is generated from the data in your browser. Nothing is uploaded, there is no account, and the SVG contains no external font or image, which is why a downloaded file opens correctly in any browser or vector editor.</p>",
    howToUse: [
      { heading: "Paste your numbers", text: "Type or paste values separated by commas, spaces or new lines. Twelve or more values give a readable plot; two is the minimum." },
      { heading: "Read the summary table", text: "Under the chart you get min, Q1, median, Q3, max, IQR, both Tukey fences, mean and standard deviation." },
      { heading: "Check the outliers", text: "Any value beyond Q1 − 1.5·IQR or Q3 + 1.5·IQR is drawn as a hollow ring and listed in the table." },
      { heading: "Download or print", text: "Use Download SVG for a scalable file, or Print to send just the chart to the printer without the rest of the page." },
    ],
    useCases: [
      { title: "Homework and exams", text: "Draw a correct box plot for a statistics question and check your quartiles against it." },
      { title: "Comparing distributions", text: "Print two plots side by side to show how a test score spread changed between two classes." },
      { title: "Spotting outliers", text: "Find the reading that sits outside the Tukey fence before it skews an average." },
    ],
    faq: [
      { q: "How are the quartiles calculated?", a: "By linear interpolation between order statistics (R type 7), the same rule Excel QUARTILE.INC and NumPy use by default. That is why Q1 of 1–10 is 3.25 rather than 3." },
      { q: "What exactly is a Tukey whisker?", a: "The whisker ends at the furthest data point still inside the fence — Q1 − 1.5·IQR on the low side, Q3 + 1.5·IQR on the high side. Points beyond the fence are outliers and are drawn as rings." },
      { q: "Is my data uploaded?", a: "No. The plot is built from your numbers inside this browser tab, and the SVG has no external references. Nothing is sent anywhere." },
      { q: "Can I use my own quartile rule?", a: "Not on this page. This tool uses the inclusive (linear interpolation) method and says so; if your course uses the exclusive method the quartiles will differ slightly, so quote the rule you used." },
      { q: "Does it support grouped data?", a: "No. You get one plot per data set. Grouped or frequency-table data must be expanded into individual values first." },
    ],
    relatedTools: ["histogram-maker", "standard-deviation-percentile-calculator", "number-line-generator", "coordinate-plane-generator", "linear-regression-calculator"],
  },

  "histogram-maker": {
    title: "Histogram Maker",
    desc: "Group numbers into bins and print a labelled histogram.",
    icon: "📊",
    category: CATEGORIES.generator,
    seoTitle: "Histogram Maker — Free Online Histogram",
    seoDesc: "Group numbers into bins and print a labelled histogram with counts, bin boundaries and a Sturges default. Runs in your browser — no upload, no sign-up.",
    seoKeywords: [
      "histogram maker online free",
      "create histogram from data",
      "frequency histogram generator",
      "bin width calculator chart",
      "sturges rule histogram",
      "printable histogram template",
      "free histogram svg download",
      "make histogram without excel",
      "data distribution chart tool",
      "frequency distribution graph",
      "histogram bins calculator",
      "online chart maker statistics",
    ],
    description:
      "<p>Turn a list of numbers into a histogram with labelled bars and counts. The tool picks the number of bins with Sturges&apos; rule — ceil(log2(n) + 1) — unless you type your own, and it prints the full bin table underneath so the counts can be checked by hand.</p>" +
      "<p>Bin intervals are half-open, [low, high), except the last one, which includes the maximum. That detail matters: it is the usual reason a manual histogram loses its largest value. The table lists every range with its count, and a single-valued data set is reported as one bin rather than an empty chart.</p>" +
      "<p>Everything is drawn in your browser from the numbers you paste. The SVG uses only a system font stack and inline colours, so the downloaded file prints correctly anywhere, and nothing is uploaded or stored.</p>",
    howToUse: [
      { heading: "Paste the values", text: "Separate numbers with commas, spaces or new lines. A few dozen values is the sweet spot for a readable chart." },
      { heading: "Leave bins empty or set your own", text: "Empty means Sturges' rule, which is a solid default. Type a number between 1 and 60 to see how the bin count changes the shape." },
      { heading: "Read the bin table", text: "Each range and its count is listed below the chart, so you can copy the frequencies into a report." },
      { heading: "Download or print", text: "Download SVG keeps it vector-sharp; Print sends only the chart to the printer." },
    ],
    useCases: [
      { title: "Test scores", text: "See whether a class result is clustered around the mean or spread into two groups." },
      { title: "Response times", text: "Plot latency samples to show the slow tail that an average would hide." },
      { title: "Teaching bins", text: "Change the bin count live to show how the same data can look smooth or spiky." },
    ],
    faq: [
      { q: "How many bins should I use?", a: "Leave it empty and Sturges' rule decides: ceil(log2(n) + 1). It is a good default for small samples. With many values you may prefer more bins — the shape changes, so report the count you used." },
      { q: "Why is the largest value counted?", a: "Intervals are [low, high) except the final one, which is [low, high]. That keeps the maximum in the chart instead of dropping it, which is what happens if every bin is half-open." },
      { q: "Is my data sent anywhere?", a: "No. Binning and drawing happen in your browser. The SVG contains no external font, image or script reference." },
      { q: "What happens with identical values?", a: "If every value is the same there is no range to divide, so the tool returns a single bin holding all of them and says so, rather than showing an empty chart." },
      { q: "Can I get the raw frequencies?", a: "Yes — the bin table under the chart lists each range with its count, and the counts always add up to the number of values you entered." },
    ],
    relatedTools: ["box-plot-maker", "standard-deviation-percentile-calculator", "number-line-generator", "coordinate-plane-generator", "linear-regression-calculator"],
  },

  "number-line-generator": {
    title: "Number Line Generator",
    desc: "Print a number line with custom range, ticks and labelled points.",
    icon: "📏",
    category: CATEGORIES.generator,
    seoTitle: "Number Line Generator — Free Printable",
    seoDesc: "Print a number line with your own range, tick step and labelled points, negatives included. Runs entirely in your browser — no upload, no sign-up needed.",
    seoKeywords: [
      "number line generator printable",
      "printable number line with negatives",
      "blank number line maker",
      "number line with ticks free",
      "maths number line template",
      "number line to 20 printable",
      "number line svg download",
      "fraction number line maker",
      "number line with labels online",
      "free classroom number line",
      "custom number line generator",
      "number line worksheet maker",
    ],
    description:
      "<p>Make a number line with exactly the range and tick spacing you need, then mark points on it with labels. Negative ranges, decimals and fractions all work, so the same tool covers a reception class line from 0 to 10 and a secondary lesson on −3 to 3 in steps of a quarter.</p>" +
      "<p>The step must divide the range evenly. If it does not, the last tick would stop short of the maximum, so the tool refuses and tells you the span instead of quietly drawing a wrong axis. Above 120 ticks it also stops, because the labels would overlap and the diagram would be unreadable.</p>" +
      "<p>The chart is SVG produced in your browser: it prints at any size, downloads as a single self-contained file with no linked font, and nothing you type is uploaded.</p>",
    howToUse: [
      { heading: "Set the range", text: "Enter the minimum and maximum, including negative numbers. Keep the span under 500 units." },
      { heading: "Choose the tick step", text: "Pick a step that divides the range evenly — the tool tells you if it does not." },
      { heading: "Add points and labels", text: "List point values separated by commas, and their labels in the same order. Points outside the range are skipped." },
      { heading: "Download or print", text: "Download SVG for reuse, or Print to send the line alone to the printer." },
    ],
    useCases: [
      { title: "Classroom handouts", text: "Print a blank line from 0 to 20 for a lesson on counting and place value." },
      { title: "Inequalities", text: "Show −3 to 3 in quarter steps and mark the endpoints of an inequality." },
      { title: "Rounding practice", text: "Mark midpoints between tens so students can see which way a number rounds." },
    ],
    faq: [
      { q: "Why does it say my step does not divide the range?", a: "Because the last tick would not land on the maximum, which makes the axis misleading. Pick a step that fits exactly, for example a step of 0.5 on a range of −2 to 2." },
      { q: "Can the line include negative numbers?", a: "Yes. Enter a negative minimum and the axis is drawn through zero with the origin marked heavier than the other ticks." },
      { q: "How many points can I mark?", a: "There is no hard limit, but labels start to collide past about ten. Points outside the range are skipped silently, so widen the range if one is missing." },
      { q: "Is this file okay to print at A4?", a: "Yes. The SVG has a viewBox and scales to the paper width, and the print view strips the site navigation so only the line goes on the page." },
      { q: "Is anything uploaded?", a: "No. The line is drawn in your browser and the file contains no external references." },
    ],
    relatedTools: ["coordinate-plane-generator", "fraction-calculator", "math-worksheet-generator", "histogram-maker", "box-plot-maker", "unit-circle"],
  },

  "ab-test-significance-calculator": {
    title: "A/B Test Significance Calculator",
    desc: "Check whether an A/B test lift is statistically significant.",
    icon: "🧪",
    category: CATEGORIES.utility,
    seoTitle: "A/B Test Significance — Free Calculator",
    seoDesc: "Check whether an A/B test result is statistically significant: two-proportion z-test with p-value, lift and confidence interval. Runs in your browser.",
    seoKeywords: [
      "ab test significance calculator",
      "two proportion z test calculator",
      "statistical significance calculator free",
      "p value calculator for ab test",
      "conversion rate significance test",
      "ab test confidence interval",
      "split test significance online",
      "z score p value calculator",
      "ab testing sample result check",
      "free significance calculator no signup",
      "lift significance calculator",
      "ab test winner calculator",
    ],
    description:
      "<p>Paste the visitors and conversions for two variants and find out whether the difference is real. This is a two-proportion z-test: it computes the pooled proportion, the standard error, the z statistic and the two-sided p-value, then reports the relative lift and a confidence interval on the absolute difference.</p>" +
      "<p>Unlike a plain percentage calculator, this one tells you when the test cannot be read at all — both variants at 0% or 100% give an undefined z statistic and you get a sentence saying so instead of a fake number. The confidence interval uses the unpooled standard error, which is the usual convention, while the test statistic uses the pooled one.</p>" +
      "<p>The computation runs in your browser: your conversion data stays on the device, there is no account and no upload.</p>",
    howToUse: [
      { heading: "Enter both variants", text: "Put visitors and conversions for A and B. Conversions cannot exceed visitors — the tool checks." },
      { heading: "Pick a confidence level", text: "90%, 95% or 99%. The matching critical z value is shown next to the option." },
      { heading: "Read the verdict", text: "The z statistic, two-sided p-value and a plain yes-or-no line tell you whether the difference clears the threshold." },
      { heading: "Check the interval", text: "If the confidence interval for the difference crosses zero, the result is not significant even if the lift looks large." },
    ],
    useCases: [
      { title: "Landing page tests", text: "Decide whether a 13% conversion rate really beats 10% on the same traffic." },
      { title: "Email subject tests", text: "Check an open-rate difference before rolling a subject line out to the whole list." },
      { title: "Reviewing a dashboard", text: "Recalculate a vendor's reported significance yourself instead of trusting the badge." },
    ],
    faq: [
      { q: "Which test is this?", a: "A two-proportion z-test with a pooled standard error. It assumes the two samples are independent and reasonably large — the usual rule of thumb is at least five successes and five failures per variant." },
      { q: "Is this a power analysis?", a: "No. It tells you whether a finished test is significant; it does not tell you how long to run it. Use the sample size calculator to plan the test before you start." },
      { q: "Why is my result not significant with a big lift?", a: "Significance depends on the sample size as well as the difference. A large lift on a handful of visitors produces a wide confidence interval that includes zero." },
      { q: "Does it correct for peeking at the results?", a: "No. Checking a test every day and stopping when it turns significant inflates the false positive rate. This is a fixed-horizon test, not a sequential one." },
      { q: "Is my data uploaded?", a: "No. The arithmetic happens in your browser. There is no account and no request." },
    ],
    relatedTools: ["survey-sample-size-calculator", "probability-distribution-calculator", "standard-deviation-percentile-calculator", "percentage-calculator", "calculators"],
  },

  "bmr-calculator": {
    title: "BMR Calculator",
    desc: "Estimate your basal metabolic rate and daily calorie needs.",
    icon: "🔥",
    category: CATEGORIES.utility,
    seoTitle: "BMR Calculator — Free Daily Calorie Needs",
    seoDesc: "Estimate basal metabolic rate with Mifflin-St Jeor and see daily calorie needs at five activity levels plus cut and bulk targets. No upload, runs locally.",
    seoKeywords: [
      "bmr calculator mifflin st jeor",
      "basal metabolic rate calculator",
      "daily calorie needs calculator",
      "tdee calculator free",
      "how many calories should i eat",
      "bmr and tdee calculator",
      "calorie deficit calculator",
      "maintenance calories calculator",
      "bmr calculator male female",
      "resting metabolic rate estimate",
      "free bmr calculator no signup",
      "activity level calorie calculator",
    ],
    description:
      "<p>Estimate your basal metabolic rate with the Mifflin-St Jeor equation, then see total daily energy expenditure at five activity levels from sedentary to athlete. Three goal rows sit underneath: a 20% deficit, maintenance at moderate activity, and a 10% surplus.</p>" +
      "<p>The tool prints the formula it used with your own numbers substituted in, so you can check the arithmetic. It asks for sex because Mifflin-St Jeor has two coefficient sets, and it needs weight in kilograms, height in centimetres and age in years — convert first with the unit converter if you work in pounds and feet.</p>" +
      "<p>Everything is calculated on the device; nothing is uploaded. Be clear about what this is: a population equation, not a measurement. It does not know your body composition, so it will be off for very muscular or pregnant users and it is not medical advice.</p>",
    howToUse: [
      { heading: "Pick the coefficient set", text: "Choose male or female — Mifflin-St Jeor uses +5 or −161 in the final term." },
      { heading: "Enter weight, height and age", text: "Kilograms, centimetres and years. Use the unit converter first if you have pounds and inches." },
      { heading: "Read your BMR", text: "The first row is resting energy for a full day of doing nothing." },
      { heading: "Choose an activity level", text: "Each of the five tiers shows a daily calorie figure; pick the one that honestly matches your week." },
    ],
    useCases: [
      { title: "Setting a calorie target", text: "Get a maintenance figure before deciding on a deficit or a surplus." },
      { title: "Understanding a label", text: "Compare your estimated daily burn with what a meal plan claims to provide." },
      { title: "Starting a training plan", text: "See how the activity multiplier moves the number as your weekly volume changes." },
    ],
    faq: [
      { q: "Is BMR the same as TDEE?", a: "No. BMR is what you burn at complete rest. TDEE multiplies it by an activity factor — 1.2 for sedentary up to 1.9 for an athlete — to estimate a real day." },
      { q: "How accurate is Mifflin-St Jeor?", a: "It is the equation most dietitians use and is typically within about 10% for most adults, but it ignores body composition. Treat the number as a starting point and adjust from real weight trends over three to four weeks." },
      { q: "Why does it ask for sex?", a: "The published equation has two coefficient sets and the sex term accounts for average differences in lean mass. Pick the set that applies to you." },
      { q: "Can I use pounds and feet?", a: "Convert them first — this calculator takes kilograms and centimetres. The unit converter handles lb to kg and ft to cm." },
      { q: "Is this medical advice?", a: "No. It is an estimate from a published formula. If you have a health condition, are pregnant, or are planning a large calorie change, talk to a clinician." },
    ],
    relatedTools: ["heart-rate-zone-calculator", "unit-converter", "percentage-calculator", "date-age-calculator", "calculators"],
  },

  "coffee-to-water-ratio-calculator": {
    title: "Coffee to Water Ratio Calculator",
    desc: "Work out grams of coffee and millilitres of water to brew.",
    icon: "☕",
    category: CATEGORIES.utility,
    seoTitle: "Coffee Ratio Calculator — Free Brew Guide",
    seoDesc: "Work out grams of coffee and millilitres of water for any brew ratio, in either direction, with a cup count. Runs in your browser — no upload, no sign-up.",
    seoKeywords: [
      "coffee to water ratio calculator",
      "coffee ratio 1:16 calculator",
      "grams of coffee per cup",
      "pour over ratio calculator",
      "coffee brewing calculator free",
      "how much coffee for 500ml water",
      "brew ratio calculator grams",
      "coffee dose calculator",
      "french press ratio calculator",
      "coffee water ratio chart",
      "free coffee calculator no signup",
      "specialty coffee ratio tool",
    ],
    description:
      "<p>Enter a ratio, then either the coffee weight in grams or the water volume in millilitres, and the other number follows. The ratio can come from the four presets — 1:15 for a strong cup through 1:18 for a lighter one — or from your own figure, and a cup count assumes 240 ml per cup.</p>" +
      "<p>Water is taken to have a density of 1 g/ml, so the two units are interchangeable here; that assumption is stated rather than hidden. If you fill in both fields, the coffee weight wins and the result row tells you which one the answer was based on.</p>" +
      "<p>The calculator runs entirely in your browser and stores nothing. A ratio is only a starting point: grind size, roast level, water temperature and the dripper all move the extraction, which is why the footnote says so.</p>",
    howToUse: [
      { heading: "Choose a ratio", text: "1:15 to 1:18 covers most pour-over and filter recipes, or pick Custom and type your own." },
      { heading: "Enter one quantity", text: "Type the coffee weight in grams, or the water volume in millilitres if that is what your recipe gives." },
      { heading: "Read the other side", text: "The missing value appears immediately, along with the number of 240 ml cups." },
      { heading: "Adjust and compare", text: "Change the ratio to see how the same dose tastes lighter or stronger, then keep the one you liked." },
    ],
    useCases: [
      { title: "Morning pour-over", text: "Turn a 15 g dose into the right water volume at 1:16 without opening a recipe." },
      { title: "Batch brewing", text: "Work backwards from one litre of water to the coffee weight you need." },
      { title: "Dialling in a new bean", text: "Start at 1:16 and move the ratio one step at a time to taste the difference." },
    ],
    faq: [
      { q: "What ratio should I start with?", a: "1:16 is a common starting point for filter coffee: 15 g of coffee to 240 ml of water. Try 1:15 if you like it stronger and 1:17 or 1:18 if it tastes heavy." },
      { q: "Are grams and millilitres the same here?", a: "For water, effectively yes — one millilitre of water weighs one gram. Coffee is measured by weight because a scoop holds different amounts of light and dark roast." },
      { q: "How many cups is that?", a: "The cup count divides the water by 240 ml, which is the usual filter-coffee cup. Espresso and small cups will differ." },
      { q: "Does grind size change the answer?", a: "Not the ratio, but it changes the extraction. A finer grind with the same ratio pulls more from the coffee, so adjust ratio and grind together one at a time." },
      { q: "Is my data uploaded?", a: "No. There is no request of any kind; the arithmetic happens in your browser." },
    ],
    relatedTools: ["recipe-scaler", "unit-converter", "percentage-calculator", "calculators"],
  },

  "concrete-calculator": {
    title: "Concrete Calculator",
    desc: "Estimate how much concrete you need for a slab, footing or post.",
    icon: "🧱",
    category: CATEGORIES.utility,
    seoTitle: "Concrete Calculator — Free Concrete Volume",
    seoDesc: "Estimate concrete volume for a slab, footings, a round column or steps, with a waste allowance and a 40 lb bag count. Runs in your browser, no upload.",
    seoKeywords: [
      "concrete calculator volume",
      "concrete slab calculator",
      "how many bags of concrete",
      "concrete volume m3 calculator",
      "footing concrete calculator",
      "concrete for round post calculator",
      "40 lb bag concrete count",
      "stair concrete volume calculator",
      "free concrete estimator",
      "concrete yard calculator",
      "calculate concrete needed slab",
      "concrete calculator no signup",
    ],
    description:
      "<p>Pick a shape — slab, footings, round column or steps — enter the dimensions and get the volume in cubic metres, litres and cubic feet. A waste allowance, 5% by default, is added on top, and the result includes how many 40 lb bags of mix that comes to.</p>" +
      "<p>Each shape uses its own geometry rather than one generic box: columns use πr²h multiplied by a count, steps multiply length × width × step height by the number of steps, and footings multiply one footing by a count. The result rows show both the raw volume and the volume with waste so you can see what the allowance contributed.</p>" +
      "<p>All arithmetic is local and there is no network request. Be clear that separate from geometry this is an ordering estimate: the bag count divides the volume by about 0.010 m³ per 40 lb bag, which is the figure printed on the bag. Check your product's data sheet before ordering.</p>",
    howToUse: [
      { heading: "Choose the shape", text: "Slab, footings, round column or steps — the fields you need depend on the choice." },
      { heading: "Enter dimensions in metres", text: "Length, width and thickness for flat work; diameter and height for a column." },
      { heading: "Set the count and waste", text: "Count multiplies footings, columns and steps. The waste allowance defaults to 5%; 10% is sensible for uneven ground." },
      { heading: "Read volume and bags", text: "Volume appears in m³, litres and cubic feet, with the bag count rounded up." },
    ],
    useCases: [
      { title: "Patio slab", text: "Work out how much concrete a 4 m × 3 m slab at 100 mm needs." },
      { title: "Fence posts", text: "Size the footings for a run of posts, with a count and a waste allowance." },
      { title: "Garden steps", text: "Estimate the volume for a set of steps before ordering bags or a mixer." },
    ],
    faq: [
      { q: "How many bags of concrete in a cubic metre?", a: "About 100 of the 40 lb bags, because one yields roughly 0.010 m³. Ready-mix is ordered in cubic metres or cubic yards and is far cheaper at this scale." },
      { q: "Why is there a waste allowance?", a: "Spill, uneven sub-base and over-filling the form all eat into what you mixed. Five percent covers a tidy slab; ten percent is safer on rough ground." },
      { q: "Does it handle irregular shapes?", a: "No. The four shapes cover the common jobs. Break an L-shaped slab into rectangles, calculate each and add the volumes." },
      { q: "Should I measure in metres or feet?", a: "Metres. If your dimensions are in feet, convert first — one foot is 0.3048 m." },
      { q: "Is anything sent to a server?", a: "No. This is arithmetic in your browser; the page makes no request." },
    ],
    relatedTools: ["volume-calculator", "area-calculator", "paint-calculator", "unit-converter", "percentage-calculator"],
  },

  "final-grade-calculator": {
    title: "Final Grade Calculator",
    desc: "See what score you need on the final exam to hit your grade.",
    icon: "🎓",
    category: CATEGORIES.utility,
    seoTitle: "Final Grade Calculator — Free Grade Needed",
    seoDesc: "Work out the score you need on a final exam to reach your target grade, with pass, hold and target scenarios. Runs in your browser — no upload needed.",
    seoKeywords: [
      "final grade calculator",
      "what do i need on my final exam",
      "exam grade needed calculator",
      "final exam percentage calculator",
      "grade target calculator free",
      "how much do i need to pass",
      "weighted grade calculator final",
      "semester grade calculator",
      "final exam weight calculator",
      "will i pass calculator",
      "grade needed to pass course",
      "free final grade tool",
    ],
    description:
      "<p>Enter your current grade, the weight of the final exam and the grade you want. The tool solves target = current × (1 − weight) + final × weight for the final, so you see the exact score you need.</p>" +
      "<p>Because a single number can look more precise than the inputs deserve, three scenarios sit underneath: the score needed just to pass with 60%, the score that simply holds your current grade, and the score for your target. Two edge cases get plain English rather than a nonsense percentage — a result above 100 is reported as not reachable, and a result at or below zero as already secured.</p>" +
      "<p>Everything is calculated in your browser and nothing is uploaded. Related grades tools: the GPA calculator converts a whole course list, and the weighted average calculator handles a generalised set of items with weights.</p>",
    howToUse: [
      { heading: "Enter your current grade", text: "As a percentage of the work graded so far, not as points." },
      { heading: "Enter the exam weight", text: "How much the final is worth in percent. Zero is rejected because no score could change the outcome." },
      { heading: "Set your target", text: "The final grade you want to reach." },
      { heading: "Read the answer and the scenarios", text: "One row tells you what you need; the following rows show the pass, hold and target cases." },
    ],
    useCases: [
      { title: "Exam week", text: "Find out whether the grade you want is still reachable before you plan revision." },
      { title: "Negotiating a target", text: "Check the score needed for a pass, a 2:1 or an A, and pick what to aim for." },
      { title: "Checking a syllabus", text: "Test how much the exam actually matters by moving its weight." },
    ],
    faq: [
      { q: "What if my current grade already guarantees the target?", a: "You get an 'already secured' message: even a zero on the final leaves you at or above the target." },
      { q: "What if the score needed is over 100?", a: "The tool says not reachable rather than showing 104%. That means the target cannot be hit with this exam alone." },
      { q: "Does it handle dropped or curved marks?", a: "No. It assumes your current grade covers everything except the final and that the exam is a single score with no curve or extra credit." },
      { q: "How is it different from the GPA calculator?", a: "This works on one course and one exam. The GPA calculator takes a list of courses with credit hours and produces a weighted grade point average." },
      { q: "Is my grade uploaded?", a: "No. The calculation is a single line of algebra performed in your browser." },
    ],
    relatedTools: ["gpa-calculator", "weighted-average-calculator", "percentage-calculator", "calculators", "arithmetic-sequence"],
  },

  "fuel-economy-calculator": {
    title: "Fuel Economy Calculator",
    desc: "Convert MPG to L/100 km and work out trip fuel cost.",
    icon: "⛽",
    category: CATEGORIES.utility,
    seoTitle: "Fuel Economy — Free MPG to L/100km",
    seoDesc: "Convert fuel economy between US mpg, UK mpg, L/100 km and km/L, and work out trip fuel and cost. Runs in your browser — no upload, no sign-up required.",
    seoKeywords: [
      "mpg to l/100km converter",
      "fuel economy calculator free",
      "l/100km to mpg",
      "uk mpg to us mpg converter",
      "trip fuel cost calculator",
      "km per litre calculator",
      "fuel consumption converter",
      "petrol cost per km calculator",
      "convert mpg to l per 100km",
      "fuel economy unit converter",
      "how much fuel for a trip",
      "free fuel calculator browser",
    ],
    description:
      "<p>Convert a fuel economy figure between US mpg, UK mpg, litres per 100 km and kilometres per litre. All four are shown at once, with the conversion routed through L/100 km using the standard constants — 1 US gallon is 3.785411784 L, 1 UK gallon is 4.54609 L and 1 mile is 1.609344 km.</p>" +
      "<p>Add a trip distance and a fuel price and the tool also reports litres used, total cost, cost per kilometre and cost per 100 km. That turns an economy figure into the number that actually matters when you are deciding on a route.</p>" +
      "<p>There is no live fuel price lookup and no network request anywhere in the tool — the price is whatever you type. Labour and wear costs are not included, so treat the cost per km as fuel only.</p>",
    howToUse: [
      { heading: "Enter your current figure", text: "Type the number and pick the unit it is in." },
      { heading: "Read all four units", text: "US mpg, UK mpg, L/100 km and km/L appear side by side, so you can compare against any specification." },
      { heading: "Add a trip", text: "Fill in the distance in kilometres and the price per litre to get litres used and the cost." },
      { heading: "Compare routes", text: "Change the distance to see how the total cost moves; the per-km row stays constant for a given price." },
    ],
    useCases: [
      { title: "Comparing cars", text: "Put a European L/100 km figure next to a US mpg figure on the same scale." },
      { title: "Budgeting a drive", text: "Estimate the fuel bill for a long trip before you leave." },
      { title: "Expense claims", text: "Get cost per kilometre for a mileage claim." },
    ],
    faq: [
      { q: "Why are US and UK mpg different?", a: "Because the gallons are different: 3.785411784 L in the US and 4.54609 L in the UK. The same car therefore shows a much higher mpg figure in imperial units." },
      { q: "Which units do I use for litres?", a: "L/100 km is standard in most of Europe: lower is better. km/L is common in Asia: higher is better. Both are shown." },
      { q: "Does it fetch fuel prices?", a: "No. You type the price and the tool multiplies. No request leaves the browser." },
      { q: "Is the trip cost the full running cost?", a: "No — it is fuel only. Tyres, servicing, insurance and depreciation are not included." },
      { q: "Why does the value look odd for 0?", a: "Zero is rejected: dividing by zero would give an infinite consumption. Enter a positive figure." },
    ],
    relatedTools: ["speed-distance-time-calculator", "unit-converter", "percentage-calculator", "calculators"],
  },

  "gpa-calculator": {
    title: "GPA Calculator",
    desc: "Turn letter grades and credit hours into a weighted GPA.",
    icon: "📜",
    category: CATEGORIES.utility,
    seoTitle: "GPA Calculator — Free Weighted GPA Tool",
    seoDesc: "Turn letter grades and credit hours into a weighted GPA on the standard 4.0 scale, with a per-course quality-point breakdown. No upload, runs locally.",
    seoKeywords: [
      "gpa calculator weighted",
      "college gpa calculator free",
      "letter grade to gpa calculator",
      "credit hour gpa calculator",
      "semester gpa calculator",
      "4.0 scale gpa calculator",
      "percentage to gpa converter",
      "quality points calculator",
      "cumulative gpa calculator",
      "gpa calculator with credits",
      "free gpa tool no signup",
      "student gpa calculator online",
    ],
    description:
      "<p>Paste your courses as credit hours and grades — one per line — and get a weighted grade point average with a per-course quality-point breakdown. Choose the letter scale or the percentage scale; both tables are printed on the page so you can see exactly what was applied.</p>" +
      "<p>Weighted means the credit hours matter: a 4-credit lecture moves the average twice as much as a 2-credit lab. The report shows total credit hours, total quality points and the unweighted mean of the grade points, so you can see the difference weighting made.</p>" +
      "<p>The whole computation happens in your browser and your transcript never leaves the device. Be clear about scope: the tool offers the two published tables and nothing else — universities disagree about plus/minus weights, pass marks and retakes, so this does not claim to reproduce any particular school's rules.</p>",
    howToUse: [
      { heading: "Pick the grade scale", text: "Letter grades, or percentages with the standard banding printed on the page." },
      { heading: "Paste your courses", text: "One per line as: credit hours then grade, for example 3 A-." },
      { heading: "Read the weighted GPA", text: "The first row is the credit-weighted average; the second is the plain mean of the points." },
      { heading: "Check the breakdown", text: "Each row shows the credits, the grade points awarded and the quality points it contributed." },
    ],
    useCases: [
      { title: "Semester check", text: "Estimate a term GPA before the transcript posts." },
      { title: "Retake planning", text: "See how much a retaken 2-credit course moves your average." },
      { title: "Scholarship forms", text: "Get a weighted figure with the credit hours shown, not just a number." },
    ],
    faq: [
      { q: "Which conversion tables are used?", a: "A+/A 4.0, A− 3.7, B+ 3.3, B 3.0, B− 2.7, C+ 2.3, C 2.0, C− 1.7, D+ 1.3, D 1.0, D− 0.7, F 0. Percentages map 93+ to 4.0, then 90, 87, 83, 80, 77, 73, 70, 67 and 60 in steps of 3.3 down to 1.0, with below 60 at 0." },
      { q: "Will this match my university?", a: "Sometimes, not always. Institutions differ on plus/minus weighting, on whether a pass counts and on how retakes are averaged. The tables are printed on the page so you can check." },
      { q: "Does it handle pass/fail courses?", a: "Not directly — a pass/fail course usually carries credits but no grade points, so leave it out of the GPA and mention it separately." },
      { q: "Why is the weighted and unweighted answer different?", a: "Because credit hours differ. Weighting gives a 4-credit course twice the influence of a 2-credit one, which is how a transcript average usually works." },
      { q: "Is my transcript uploaded?", a: "No. Everything is calculated in the browser from the text you paste." },
    ],
    relatedTools: ["final-grade-calculator", "weighted-average-calculator", "percentage-calculator", "calculators", "sum"],
  },

  "heart-rate-zone-calculator": {
    title: "Heart Rate Zone Calculator",
    desc: "Work out your five training zones from age and resting pulse.",
    icon: "❤️",
    category: CATEGORIES.utility,
    seoTitle: "Heart Rate Zones — Free Training Calculator",
    seoDesc: "Work out five heart rate training zones from age and resting pulse using 220-age or Tanaka, in both %MHR and Karvonen form. No upload, in your browser.",
    seoKeywords: [
      "heart rate zone calculator",
      "heart rate training zones by age",
      "karvonen formula calculator",
      "target heart rate calculator free",
      "220 minus age heart rate",
      "tanaka formula calculator",
      "zone 2 heart rate calculator",
      "max heart rate calculator",
      "fat burn zone calculator",
      "percent maximal heart rate",
      "hr zones for running",
      "free heart rate calculator",
    ],
    description:
      "<p>Enter your age and, optionally, your resting heart rate, and the tool produces the five standard training zones. Each zone is given twice: as a percentage of maximum heart rate, and as a Karvonen heart-rate-reserve band when a resting pulse is supplied.</p>" +
      "<p>You can switch the maximum heart rate formula between the familiar 220 − age and Tanaka's 208 − 0.7 × age. The chosen formula is printed next to the result, because the two disagree by a few beats and knowing which one produced your zone matters.</p>" +
      "<p>The arithmetic is done in your browser and the resting pulse you type is not stored. Two honest caveats: 220 − age is a population rule with a spread of ten beats or more, and zones are a training guide, not medical advice — see a doctor before starting a hard programme.</p>",
    howToUse: [
      { heading: "Enter your age", text: "The one input the calculator cannot do without." },
      { heading: "Add a resting heart rate", text: "Optional. Measure it after waking, before getting out of bed, and average a few days." },
      { heading: "Choose the max HR formula", text: "220 − age is the classic rule; Tanaka's 208 − 0.7 × age is usually closer for adults over 40." },
      { heading: "Read the five zones", text: "Each zone shows the %MHR band and, when it applies, the Karvonen band in beats per minute." },
    ],
    useCases: [
      { title: "Zone 2 running", text: "Find the bpm band where an easy aerobic run should sit." },
      { title: "Cycling intervals", text: "Get zone boundaries to programme a head unit or a watch." },
      { title: "Checking a formula", text: "Compare 220 − age and Tanaka side by side for your own age." },
    ],
    faq: [
      { q: "Which maximum heart rate formula should I use?", a: "Tanaka's 208 − 0.7 × age tends to be closer for adults over 40, while 220 − age is the classic rule everyone quotes. The tool shows both, and both are estimates with a spread of about ten beats." },
      { q: "What is the Karvonen method?", a: "It uses your heart-rate reserve instead of your maximum: (max − resting) × intensity + resting. It usually gives a lower band than the same percentage of maximum, which is why both columns are shown." },
      { q: "How do I measure resting heart rate?", a: "Take it right after waking, lying still, before you sit up. Average three or four days for a figure that is not noise." },
      { q: "Are these zones safe to train by?", a: "They are estimates. If you have a heart condition, take medication that affects heart rate, or are starting after a long break, get medical advice first and use a measured maximum rather than a formula." },
      { q: "Is my resting pulse stored?", a: "No. It is used for the calculation in your browser and discarded when you close the page." },
    ],
    relatedTools: ["bmr-calculator", "stopwatch", "countdown", "unit-converter", "calculators"],
  },

  "paint-calculator": {
    title: "Paint Calculator",
    desc: "Estimate litres of paint and coats from wall size and coverage.",
    icon: "🖌️",
    category: CATEGORIES.utility,
    seoTitle: "Paint Calculator — Free Paint Estimator",
    seoDesc: "Estimate litres of paint from wall dimensions or a measured area, with coats, openings to subtract and a bucket count. Runs in your browser, no upload.",
    seoKeywords: [
      "paint calculator litres",
      "how much paint do i need",
      "wall paint coverage calculator",
      "paint per square metre calculator",
      "paint calculator with coats",
      "bucket of paint calculator",
      "room paint estimator free",
      "subtract door and window paint",
      "coverage per litre paint",
      "free paint calculator no signup",
      "calculate paint for walls",
      "paint quantity estimator",
    ],
    description:
      "<p>Work out how much paint a room needs. Either enter the width, height and number of walls and let the tool calculate the area with doors and windows subtracted, or type a measured area in square metres directly.</p>" +
      "<p>The figure that actually drives the answer is the coverage printed on the tin — typically 10 to 14 m² per litre for emulsion — so it is an input rather than a hidden constant. Add the number of coats and the tool reports litres, the area after coats, and how many buckets that is for whatever size bucket you use.</p>" +
      "<p>Like the concrete calculator, this is ordering arithmetic rather than a guarantee: new plaster and strong colour changes absorb more. The page suggests buying one extra bucket rather than running short mid-wall, and nothing is uploaded or stored.</p>",
    howToUse: [
      { heading: "Choose how you know the area", text: "Wall dimensions, or a ready-measured area in m²." },
      { heading: "Enter dimensions or the area", text: "Width, height and how many walls. Subtract doors and windows in square metres." },
      { heading: "Set coats and coverage", text: "Two coats is typical for a colour change. Copy the coverage figure from the tin." },
      { heading: "Read litres and buckets", text: "Litres needed, plus how many of your chosen bucket size that comes to." },
    ],
    useCases: [
      { title: "Living room refresh", text: "Get a litre figure for four walls, one door and two windows." },
      { title: "Ceiling and walls", text: "Run the calculator twice and add the results." },
      { title: "Comparing brands", text: "Change the coverage figure to see how a premium paint's claim changes the tin count." },
    ],
    faq: [
      { q: "How much area does a litre cover?", a: "Usually 10–14 m² for emulsion on a sealed surface. Copy the number from your tin — it varies by brand and finish and drives the whole estimate." },
      { q: "Should I subtract doors and windows?", a: "Yes, roughly. Most people subtract the full opening for a window and the door face for interior doors; the difference is small compared with the waste margin." },
      { q: "How many coats do I need?", a: "Two is normal for a colour change. A similar colour on a sealed wall may take one, and fresh plaster or a strong red may take three." },
      { q: "Does it include primer?", a: "No. Primer or undercoat is a separate job — calculate it as its own pass with the same coverage figure." },
      { q: "Is anything uploaded?", a: "No. All arithmetic happens in your browser." },
    ],
    relatedTools: ["area-calculator", "volume-calculator", "concrete-calculator", "unit-converter", "percentage-calculator"],
  },

  "recipe-scaler": {
    title: "Recipe Scaler",
    desc: "Scale a recipe up or down and get tidy, cookable amounts.",
    icon: "🥣",
    category: CATEGORIES.utility,
    seoTitle: "Recipe Scaler — Free Recipe Converter",
    seoDesc: "Scale a recipe up or down by servings or a multiplier, with optional rounding to eighths. Times and temperatures are left alone — no upload, no sign-up.",
    seoKeywords: [
      "recipe scaler calculator",
      "scale recipe up or down",
      "convert recipe servings",
      "recipe multiplier calculator",
      "halve a recipe calculator",
      "double a recipe converter",
      "scale ingredients fractions",
      "cooking calculator servings",
      "recipe converter free online",
      "divide recipe by servings",
      "recipe portion calculator",
      "free recipe scaling tool",
    ],
    description:
      "<p>Paste a recipe and scale every quantity at once — by a multiplier or by changing the number of servings. Integers, decimals, fractions like 1/2, mixed numbers like 1 1/2 and ranges like 2-3 all get scaled, and an optional rounding mode snaps the results to the nearest eighth so they stay cookable.</p>" +
      "<p>The tool is deliberately narrow: it changes quantities and nothing else. Any number followed by a temperature or a time unit is left exactly as written, because doubling a 25 minute bake would ruin the dish. Text, method steps and unit names are untouched, and no unit conversion is attempted — that is what the unit converter is for.</p>" +
      "<p>Everything happens in your browser, so a family recipe never leaves your device.</p>",
    howToUse: [
      { heading: "Paste the recipe", text: "Include the ingredient lines; method text is fine to leave in as it is copied through unchanged." },
      { heading: "Scale by servings or a multiplier", text: "Enter old and new servings, or just a factor such as 1.5." },
      { heading: "Pick a rounding mode", text: "Two decimals for grams, or nearest 1/8 for cups and spoons." },
      { heading: "Copy the result", text: "The scaled recipe appears on the right, ready to copy or download as a text file." },
    ],
    useCases: [
      { title: "Cooking for a crowd", text: "Scale a four-serving recipe to ten without doing the fractions in your head." },
      { title: "Halving a batch", text: "Split a cake recipe in half and get 3/4 cup rather than 0.75 cup." },
      { title: "Meal prep", text: "Multiply a recipe by five for the week and keep the amounts readable." },
    ],
    faq: [
      { q: "Does it scale the cooking time?", a: "No, and deliberately so. Time and temperature depend on thickness and cookware, not on quantity, so those numbers are left untouched — adjust them yourself." },
      { q: "Which number formats are recognised?", a: "Whole numbers, decimals, simple fractions like 1/2, mixed numbers like 1 1/2 and ranges like 2-3. Anything else is copied through as text." },
      { q: "What does the 1/8 rounding do?", a: "It snaps each scaled amount to the nearest eighth and writes it as a mixed number, so 0.333 cup becomes 3/8 cup — what a measuring cup set can actually do." },
      { q: "Why did one of my numbers not change?", a: "It was probably followed by a time or temperature unit, or it was not recognised as an amount. Check the footnote — the tool leaves those deliberately." },
      { q: "Is my recipe uploaded?", a: "No. The whole transformation happens in your browser from the text you paste." },
    ],
    relatedTools: ["coffee-to-water-ratio-calculator", "ratio-calculator", "fraction-calculator", "unit-converter", "text-formatter"],
  },

  "survey-sample-size-calculator": {
    title: "Survey Sample Size Calculator",
    desc: "Work out how many responses a survey needs for a margin of error.",
    icon: "📋",
    category: CATEGORIES.utility,
    seoTitle: "Sample Size Calculator — Free Survey Size",
    seoDesc: "Work out how many survey responses you need for a chosen margin of error and confidence level, with finite-population correction. No upload, runs locally.",
    seoKeywords: [
      "sample size calculator survey",
      "how many responses do i need",
      "margin of error calculator sample",
      "cochran sample size formula",
      "survey sample size 95 confidence",
      "finite population correction calculator",
      "sample size for proportion",
      "questionnaire sample size",
      "polling sample size calculator",
      "sample size calculator free online",
      "confidence level sample size",
      "minimum survey responses",
    ],
    description:
      "<p>Decide how many responses a survey needs. Enter a confidence level and a margin of error and the tool applies Cochran's formula with p = 0.5 — the worst case for a proportion, which gives the largest and therefore safest sample.</p>" +
      "<p>If you know the population size, the finite-population correction is applied on top, and the result shows both the uncorrected n₀ and the corrected n. A share row tells you what fraction of the population you would have to survey, which is often the number that changes a decision.</p>" +
      "<p>The calculator is arithmetic in your browser and nothing is uploaded. Read the assumption: this is a simple random sample. Stratified or cluster designs need different maths, and non-response means you have to invite more people than the number shown.</p>",
    howToUse: [
      { heading: "Choose a confidence level", text: "95% is the usual default; 90% and 99% are one click away with their z values shown." },
      { heading: "Set the margin of error", text: "The half-width of the interval in percentage points — 5% is a common target." },
      { heading: "Add the population size", text: "Optional. For small populations, the correction meaningfully reduces the sample you need." },
      { heading: "Read the answer", text: "Responses needed, the uncorrected figure and, if a population was given, the share of it." },
    ],
    useCases: [
      { title: "Employee survey", text: "Work out how many of 1,200 staff need to answer for ±5%." },
      { title: "Course evaluations", text: "Size a survey before the term ends so you can act on the result." },
      { title: "Product research", text: "Check whether a 200-response survey can support the claim you want to make." },
    ],
    faq: [
      { q: "Why p = 0.5?", a: "Because p(1−p) is largest at 0.5, so the formula returns the biggest sample. If you already expect a 90%/10% split you could use that and need fewer responses — the tool keeps the safe choice and says so." },
      { q: "What does the finite population correction do?", a: "It shrinks the required sample when the population is small relative to it: n = n₀ / (1 + (n₀−1)/N). For a population in the millions the effect is negligible." },
      { q: "Is this the same as an A/B test sample size?", a: "No. This is a single proportion; the connected A/B significance calculator compares two proportions. Use this page to size a survey, not to plan a test." },
      { q: "What about people who do not respond?", a: "The number is the responses you need, not the invitations you send. If you expect a 30% response rate, invite roughly three times as many people." },
      { q: "Does it support stratified sampling?", a: "No. It assumes a simple random sample. Stratified or cluster designs change the variance and need their own calculations, usually done by hand or with a statistical package." },
    ],
    relatedTools: ["ab-test-significance-calculator", "percentage-calculator", "probability-distribution-calculator", "standard-deviation-percentile-calculator", "calculators"],
  },

  "weighted-average-calculator": {
    title: "Weighted Average Calculator",
    desc: "Average values with weights and see the running contribution.",
    icon: "⚖️",
    category: CATEGORIES.utility,
    seoTitle: "Weighted Average Calculator — Free Online",
    seoDesc: "Average values with weights and see each row's contribution, alongside the plain mean. Weights are normalised for you — no upload, in your browser only.",
    seoKeywords: [
      "weighted average calculator",
      "weighted mean calculator online",
      "average with weights free",
      "weighted percentage calculator",
      "grade weighted average",
      "weighted mean of values",
      "weighted average formula calculator",
      "calculate weighted mean",
      "weighted average no signup",
      "contribution to weighted mean",
      "weighted average two columns",
      "free weighted calculator",
    ],
    description:
      "<p>Paste one value and its weight per line and get a weighted average, the plain unweighted mean for comparison, the total weight and a contribution column for every row.</p>" +
      "<p>The weights do not have to add up to 1 or 100: they are normalised internally and the share column shows what each one became. That is the detail people trip over when hand-calculating, so the tool makes it visible. A negative weight is rejected rather than silently flipping the ranking.</p>" +
      "<p>The contribution column is value × weight ÷ total weight, and those contributions add up to the weighted average — a quick way to see which rows actually move the result. Everything is computed in your browser; nothing is uploaded.</p>",
    howToUse: [
      { heading: "Paste value/weight pairs", text: "One per line, separated by a space or comma — for example 85 30." },
      { heading: "Read the summary", text: "Weighted average, plain mean and total weight appear at the top of the report." },
      { heading: "Check the share column", text: "Each row shows what percentage of the total weight it carried." },
      { heading: "Compare the contributions", text: "The last column adds up to the weighted average, so the biggest movers are obvious." },
    ],
    useCases: [
      { title: "Course grades", text: "Average scores where the final is worth more than a quiz." },
      { title: "Portfolio returns", text: "Weight assets by position size to get a weighted return." },
      { title: "Review scores", text: "Combine feedback categories that matter different amounts." },
    ],
    faq: [
      { q: "Do my weights need to sum to 100?", a: "No. They are normalised by the total, and the share column shows the percentages that produced. Weights that sum to 100 give the same answer as the same ratios scaled to 1." },
      { q: "What is the difference from a plain mean?", a: "A plain mean counts every row equally. A weighted average lets some rows count more, which is what you want when the rows represent different amounts — credits, money, time." },
      { q: "Why did a negative weight fail?", a: "A negative weight would subtract a row's influence, which usually means a typo. The tool refuses instead of quietly producing a surprising answer." },
      { q: "How do I check the result by hand?", a: "Multiply each value by its weight, add those up and divide by the total weight. The contribution column shows each of those products already divided by the total, and they sum to the answer." },
      { q: "Is my data sent anywhere?", a: "No. The report is generated in your browser from the text you paste." },
    ],
    relatedTools: ["gpa-calculator", "final-grade-calculator", "percentage-calculator", "standard-deviation-percentile-calculator", "sum", "calculators"],
  },

  "area-calculator": {
    title: "Area Calculator",
    desc: "Find the area of a rectangle, circle, triangle or trapezoid.",
    icon: "⬛",
    category: CATEGORIES.utility,
    seoTitle: "Area Calculator — Free Geometry Helper",
    seoDesc: "Find the area of a rectangle, square, triangle, circle, trapezoid, parallelogram, ellipse or sector, with the formula shown. Runs in your browser, no upload.",
    seoKeywords: [
      "area calculator online free",
      "rectangle area calculator",
      "triangle area calculator",
      "circle area calculator",
      "trapezoid area calculator",
      "parallelogram area formula",
      "ellipse area calculator",
      "sector area calculator",
      "geometry area helper",
      "find area of shape",
      "area of a shape calculator",
      "free geometry calculator",
    ],
    description:
      "<p>One shape picker, eight formulas: rectangle, square, triangle, circle, trapezoid, parallelogram, ellipse and circular sector. Enter the dimensions and get the area with the formula printed next to it, plus perimeter or diagonal where the shape has an obvious one.</p>" +
      "<p>Triangle area here is ½ × base × height, which is what the fields can express. If you know three sides instead — or two sides and an included angle — the triangle calculator solves the whole triangle and computes the area from that, so both routes give the same answer when the data describes the same triangle.</p>" +
      "<p>The arithmetic happens in your browser and nothing is uploaded. Units are whatever you type: centimetres in, square centimetres out, and the ellipse perimeter uses Ramanujan's second approximation rather than a rough 2π√((a²+b²)/2).</p>",
    howToUse: [
      { heading: "Pick a shape", text: "The shape determines which formula runs — fields the shape does not use are ignored." },
      { heading: "Enter the dimensions", text: "Base and height, radius, or semi-axes, depending on the shape you chose." },
      { heading: "Read the area and the formula", text: "Each result row shows the formula it used, so the working is visible." },
      { heading: "Check extra values", text: "Perimeter, diagonal or arc length appear where they are defined." },
    ],
    useCases: [
      { title: "Flooring and tiling", text: "Get the area of a room or a feature shape before buying material." },
      { title: "Homework", text: "Check an answer and see the formula it came from." },
      { title: "Paint and concrete", text: "Work out the area, then pass it to the paint or concrete calculator." },
    ],
    faq: [
      { q: "How is triangle area calculated?", a: "As ½ × base × height. That is all the fields can express; for three sides use the triangle calculator, which uses the cosine rule and ½ab·sin C." },
      { q: "Why is the ellipse perimeter an approximation?", a: "The exact perimeter is an elliptic integral with no elementary closed form. Ramanujan's second approximation is accurate to better than one part in a million for ordinary eccentricities." },
      { q: "Which units are used?", a: "Whatever you type. The tool never converts, so centimetres give square centimetres and metres give square metres." },
      { q: "Can it calculate the area of an irregular shape?", a: "Not directly. Split it into shapes from the list, calculate each and add the results — trapezoids and triangles cover most room shapes." },
      { q: "Is anything uploaded?", a: "No. The formulas are evaluated in your browser." },
    ],
    relatedTools: ["circle-calculator", "volume-calculator", "triangle-calculator", "paint-calculator", "unit-converter", "right-triangle-calculator"],
  },

  "circle-calculator": {
    title: "Circle Calculator",
    desc: "Find radius, diameter, area and circumference from any one value.",
    icon: "⭕",
    category: CATEGORIES.utility,
    seoTitle: "Circle Calculator — Free Area and Radius",
    seoDesc: "Find radius, diameter, circumference and area from any one of them, with the formula for each step. Runs in your browser — no upload, no sign-up needed.",
    seoKeywords: [
      "circle calculator radius diameter",
      "circumference calculator",
      "area of a circle calculator",
      "radius from circumference",
      "diameter from area calculator",
      "circle formulas calculator",
      "find radius from area",
      "circle circumference to radius",
      "pi circle calculator free",
      "circle geometry calculator",
      "free circle calculator online",
      "circle measurements tool",
    ],
    description:
      "<p>Fill in any one of radius, diameter, circumference or area and the other three follow. The tool also shows which value you based the answer on, so a typo in the wrong box is obvious rather than hidden.</p>" +
      "<p>Fill in two fields and it stops with a message asking you to clear one — that is deliberate, because silently preferring one value would hide a mistake. π is the browser's double-precision Math.PI and every result is shown to four decimals.</p>" +
      "<p>The conversion happens in your browser with no request of any kind. Units are yours: the area is the square of whatever unit you typed, so it pairs naturally with the area calculator and the unit circle for trigonometry.</p>",
    howToUse: [
      { heading: "Enter one value", text: "Radius, diameter, circumference or area — only one is needed." },
      { heading: "Let the rest fill in", text: "The other three appear immediately, each with the formula it came from." },
      { heading: "Check which value was used", text: "The first row names the input the answer was based on." },
      { heading: "Change the value", text: "Editing the same field recomputes everything without clearing the others." },
    ],
    useCases: [
      { title: "Sizing a round table", text: "Turn a circumference measurement into a diameter to check it fits." },
      { title: "Fabric and material", text: "Get the area of a circular piece before cutting." },
      { title: "Checking coursework", text: "See the formula beside each derived value." },
    ],
    faq: [
      { q: "Why can I only fill one field?", a: "Because the four quantities are linked by fixed formulas — filling two would be over-determined and one of them would have to be ignored. The tool asks you to clear the extra one instead." },
      { q: "How is the area derived from the circumference?", a: "Radius first: r = C / 2π, then A = πr². Doing it that way keeps the error at one rounding step." },
      { q: "How accurate are the results?", a: "Double precision internally, four decimals displayed. π is Math.PI rather than 3.14, so the answer matches a spreadsheet." },
      { q: "Does it handle spheres or cylinders?", a: "Not here — this is a flat circle. The volume calculator covers cylinders, cones, spheres and hemispheres." },
      { q: "Is my data uploaded?", a: "No, the calculation is local." },
    ],
    relatedTools: ["area-calculator", "unit-circle", "volume-calculator", "triangle-calculator", "unit-converter"],
  },

  "linear-regression-calculator": {
    title: "Linear Regression Calculator",
    desc: "Fit a least-squares line to your x/y data and read r squared.",
    icon: "📈",
    category: CATEGORIES.utility,
    seoTitle: "Linear Regression — Free Line of Best Fit",
    seoDesc: "Fit a least-squares line to x/y pairs and read slope, intercept, r squared and SSE. Runs entirely in your browser — no upload, no sign-up required at all.",
    seoKeywords: [
      "linear regression calculator",
      "least squares line calculator",
      "r squared calculator",
      "line of best fit calculator",
      "simple linear regression online",
      "slope intercept from data",
      "regression equation calculator",
      "sse calculator regression",
      "correlation coefficient from data",
      "linear trend calculator free",
      "fit a line to data points",
      "free regression tool",
    ],
    description:
      "<p>Paste your x/y pairs — one per line — and get the least-squares line with its slope, intercept, r squared, correlation and residual sum of squares. The fitted equation is written in the usual y = mx + b form at the top of the report.</p>" +
      "<p>The tool refuses data it cannot fit: fewer than two points, non-numeric rows, or x values that are all identical (a vertical cloud has no slope). You get a sentence explaining which, not a silent NaN. It also reports the sample means and n, which is what you need to reproduce the arithmetic by hand.</p>" +
      "<p>One independent variable only. Multiple regression, polynomial fits and prediction intervals are out of scope, and r squared alone never proves a relationship — the histogram and box plot tools are next to it for looking at the data first.</p>",
    howToUse: [
      { heading: "Paste the pairs", text: "Two numbers per line, x then y, separated by a space or comma." },
      { heading: "Read the equation", text: "The first line of the report is the fitted line in slope-intercept form." },
      { heading: "Check the fit", text: "r squared, SSE and SST tell you how much of the variation the line explains." },
      { heading: "Sanity-check the inputs", text: "n and both means are printed so you can compare against your own spreadsheet." },
    ],
    useCases: [
      { title: "Trend lines", text: "Fit a growth or decay trend to a handful of observations." },
      { title: "Homework", text: "Check slope, intercept and r² from a statistics exercise." },
      { title: "Quick forecasting", text: "Get the equation, then predict by substituting a new x." },
    ],
    faq: [
      { q: "Which method is used?", a: "Ordinary least squares for a single predictor: slope = Σ(x−x̄)(y−ȳ) / Σ(x−x̄)² and intercept = ȳ − slope·x̄." },
      { q: "What does r squared mean?", a: "The share of the variation in y explained by the line: 1 − SSE/SST. A value of 0.95 means the line accounts for 95% of the variance, not that the relationship is necessarily causal." },
      { q: "Can I do multiple regression here?", a: "No. One x column only. Multivariate fitting needs a matrix library or a statistics package; the matrix calculator here handles ordinary matrix arithmetic." },
      { q: "Why does it reject my data?", a: "Either fewer than two pairs, a row that is not two numbers, or x values that are all the same — that last case gives a vertical line with no defined slope." },
      { q: "Is my data uploaded?", a: "No. Everything runs in your browser." },
    ],
    relatedTools: ["slope-calculator", "matrix-calculator", "standard-deviation-percentile-calculator", "histogram-maker", "box-plot-maker", "coordinate-plane-generator"],
  },

  "linear-system-solver": {
    title: "Linear System Solver",
    desc: "Solve 2x2 or 3x3 linear systems and classify the answer.",
    icon: "🔠",
    category: CATEGORIES.utility,
    seoTitle: "Linear System Solver — Free 2x2 3x3 Solver",
    seoDesc: "Solve 2x2 or 3x3 linear systems and see whether the answer is unique, impossible or infinite, with the reduced matrix. No upload, runs in your browser.",
    seoKeywords: [
      "linear system solver",
      "2x2 system of equations calculator",
      "3x3 system solver online",
      "solve simultaneous equations",
      "gaussian elimination calculator",
      "linear equations solver free",
      "inconsistent system check",
      "rref calculator 3x3",
      "system of equations with steps",
      "determinant of coefficient matrix",
      "free simultaneous equations tool",
      "solve ax+by=c calculator",
    ],
    description:
      "<p>Write each equation as a row of coefficients followed by its right-hand side — <code>1 1 | 3</code> — and the solver reduces the augmented matrix with Gauss-Jordan elimination. You get the solution, the determinant of the coefficient matrix and the reduced rows.</p>" +
      "<p>More useful than the answer is the classification. The tool compares the rank of the coefficient matrix with the rank of the augmented one, so an inconsistent system is reported as having no solution and a dependent system as having infinitely many, with the number of free variables instead of a made-up number.</p>" +
      "<p>A pivot below 1e-9 counts as zero, which is the tolerance that decides those cases. The solver handles 2 × 2 and 3 × 3 systems and runs in your browser without uploading anything.</p>",
    howToUse: [
      { heading: "Pick the system size", text: "2 × 2 or 3 × 3 equations and unknowns." },
      { heading: "Type each row", text: "Coefficients then the constant, separated by spaces. The vertical bar is optional." },
      { heading: "Read the classification", text: "Unique, no solution or infinitely many — plus the ranks that decided it." },
      { heading: "Inspect the reduced rows", text: "The reduced row echelon form is printed so you can follow the elimination." },
    ],
    useCases: [
      { title: "Simultaneous equations", text: "Solve a 2 × 2 system from an algebra exercise and see the working." },
      { title: "Circuit analysis", text: "Solve the mesh equations for a small resistive network." },
      { title: "Checking consistency", text: "Find out whether three equations in three unknowns actually agree." },
    ],
    faq: [
      { q: "How does it decide there is no solution?", a: "By rank: if adding the right-hand column raises the rank, the rows contradict each other and there is no solution. The ranks are shown in the result." },
      { q: "What does 'infinitely many' mean here?", a: "The equations are dependent, so one is a combination of the others. The tool reports how many free variables remain and prints the reduced matrix rather than enumerating the family of solutions." },
      { q: "Why is the determinant shown?", a: "A non-zero determinant of the coefficient matrix means a unique solution exists. It is the fastest sanity check before looking at the numbers." },
      { q: "Can it solve 4 × 4?", a: "No. Systems stop at 3 × 3. For matrix arithmetic up to 4 × 4 use the matrix calculator, which handles determinants and inverses." },
      { q: "Is anything uploaded?", a: "No. The elimination runs in your browser." },
    ],
    relatedTools: ["matrix-calculator", "quadratic-equation-solver", "linear-regression-calculator", "scientific-calculator", "calculators"],
  },

  "matrix-calculator": {
    title: "Matrix Calculator",
    desc: "Multiply, transpose, invert and find the determinant of matrices.",
    icon: "🔢",
    category: CATEGORIES.utility,
    seoTitle: "Matrix Calculator — Free Determinant Tool",
    seoDesc: "Multiply, add, transpose, invert and take the determinant of matrices up to 4x4, with a singular-matrix check. Runs in your browser, no upload needed.",
    seoKeywords: [
      "matrix calculator online free",
      "matrix multiplication calculator",
      "determinant calculator 4x4",
      "matrix inverse calculator",
      "transpose matrix tool",
      "2x2 matrix calculator",
      "3x3 matrix determinant",
      "matrix scalar multiplication",
      "linear algebra calculator free",
      "invert 4x4 matrix online",
      "matrix addition calculator",
      "free matrix solver browser",
    ],
    description:
      "<p>Seven operations on matrices up to 4 × 4: multiply, add, subtract, scale by a scalar, transpose, determinant and inverse. Type matrix A, put a blank line, type matrix B, then pick the operation.</p>" +
      "<p>Each operation checks its own requirements rather than assuming them: multiplication reports mismatched inner dimensions, addition requires matching shapes, and determinant and inverse require a square matrix. A matrix whose pivot falls below 1e-9 is reported as singular instead of returning enormous bogus numbers.</p>" +
      "<p>Gaussian elimination with partial pivoting does the work, and both input matrices are echoed at the bottom of the result so you can check what was actually read. Nothing leaves your browser.</p>",
    howToUse: [
      { heading: "Type matrix A", text: "One row per line, entries separated by spaces or commas." },
      { heading: "Add matrix B if needed", text: "Separate the two matrices with a blank line. Operations on A alone ignore it." },
      { heading: "Choose an operation", text: "Multiply, add, subtract, scale, transpose, determinant or inverse." },
      { heading: "Read the result", text: "The result matrix appears with both inputs echoed underneath." },
    ],
    useCases: [
      { title: "Linear algebra homework", text: "Check a 3 × 3 inverse or a 4 × 4 determinant against your own working." },
      { title: "Transformation checks", text: "Multiply two small matrices to confirm a composition." },
      { title: "Testing singularity", text: "Find out whether a matrix is invertible before solving a system with it." },
    ],
    faq: [
      { q: "What sizes are supported?", a: "Up to 4 × 4. Above that the elimination cost grows quickly and the input grid becomes hard to read; use a proper linear algebra package." },
      { q: "Why was my matrix called singular?", a: "Its determinant is zero, or a pivot during elimination fell below 1e-9. Either way there is no inverse, and the tool says so instead of returning unstable numbers." },
      { q: "How is the determinant computed?", a: "By Gaussian elimination with partial pivoting, multiplying the pivots and flipping the sign for each row swap — far cheaper than the Leibniz expansion for a 4 × 4." },
      { q: "Can I multiply non-square matrices?", a: "Yes, as long as the inner dimensions match: an m × k times a k × n matrix gives an m × n result. You get a clear message when they do not." },
      { q: "Is my input uploaded?", a: "No. All arithmetic is local." },
    ],
    relatedTools: ["linear-system-solver", "linear-regression-calculator", "coordinate-plane-generator", "scientific-calculator", "calculators"],
  },

  "quadratic-equation-solver": {
    title: "Quadratic Equation Solver",
    desc: "Solve ax² + bx + c = 0 with roots, discriminant and vertex.",
    icon: "📐",
    category: CATEGORIES.utility,
    seoTitle: "Quadratic Equation Solver — Free with Steps",
    seoDesc: "Solve ax² + bx + c = 0 with the discriminant, real or complex roots, vertex and the working written out. Runs in your browser — no upload, no sign-up.",
    seoKeywords: [
      "quadratic equation solver",
      "quadratic formula calculator",
      "discriminant calculator",
      "complex roots calculator",
      "solve ax2 bx c 0",
      "vertex of a parabola calculator",
      "quadratic equation with steps",
      "factorised form calculator",
      "roots of quadratic online",
      "free quadratic solver no signup",
      "axis of symmetry calculator",
      "quadratic equation calculator",
    ],
    description:
      "<p>Enter a, b and c and get the discriminant, the nature of the roots, both roots and the vertex — plus the axis of symmetry and a factored form when the coefficients are integers with real roots.</p>" +
      "<p>Complex roots are written out explicitly with an i rather than reported as 'no solution', which is what a school calculator often does and what confuses people moving on to complex numbers. A coefficient of a = 0 degrades gracefully to a linear equation instead of dividing by zero.</p>" +
      "<p>Under the answers, the working is printed step by step: substitute into b² − 4ac, take the square root, then apply the quadratic formula. Everything is computed in your browser and nothing is uploaded.</p>",
    howToUse: [
      { heading: "Enter the three coefficients", text: "a, b and c from ax² + bx + c = 0. Use 0 for a missing term." },
      { heading: "Read the discriminant", text: "Its sign tells you whether the roots are distinct, repeated or complex." },
      { heading: "Take the roots", text: "Real roots are shown as decimals; complex roots appear as p ± qi." },
      { heading: "Follow the steps", text: "The footnote walks through the substitution and the quadratic formula with your numbers." },
    ],
    useCases: [
      { title: "Coursework", text: "Check roots and see the working, not just the answer." },
      { title: "Parabola sketching", text: "Get the vertex and axis of symmetry before drawing the curve." },
      { title: "Discriminant checks", text: "Decide whether a quadratic has real roots before solving it." },
    ],
    faq: [
      { q: "What if a = 0?", a: "Then it is not a quadratic. The tool says so and solves the resulting linear equation bx + c = 0 instead of dividing by zero." },
      { q: "How are complex roots shown?", a: "As a pair like 1.5 + 2i and 1.5 − 2i. The imaginary unit is written explicitly so nothing is silently dropped." },
      { q: "Is the vertex always shown?", a: "Yes — at x = −b/2a, with the y value from substituting back. It exists whether or not the roots are real." },
      { q: "Why is the factored form sometimes missing?", a: "It is only written when the coefficients are integers and the roots are real; messy irrationals are left in the formula form to avoid a misleading 'nicer' expression." },
      { q: "Does it solve inequalities?", a: "No. This solves equations only. The sign of the discriminant plus the vertex is usually enough to sketch x², but inequality intervals are not reported." },
    ],
    relatedTools: ["slope-calculator", "linear-system-solver", "matrix-calculator", "scientific-calculator", "coordinate-plane-generator"],
  },

  "ratio-calculator": {
    title: "Ratio Calculator",
    desc: "Solve a proportion such as 3:4 = 6:x and simplify ratios.",
    icon: "➗",
    category: CATEGORIES.utility,
    seoTitle: "Ratio Calculator — Free Proportion Solver",
    seoDesc: "Simplify a two-part ratio or solve A : B = C : x, with the fraction, percentage and share of the total. Runs in your browser — no upload, no sign-up at all.",
    seoKeywords: [
      "ratio calculator simplify",
      "proportion solver calculator",
      "solve 3:4 = 6:x",
      "ratio to percentage calculator",
      "simplify ratio online free",
      "equivalent ratio calculator",
      "ratio and proportion calculator",
      "find x in a proportion",
      "ratio simplification tool",
      "ratio to fraction calculator",
      "free ratio calculator no signup",
      "proportion cross multiply",
    ],
    description:
      "<p>Two jobs in one: simplify a ratio such as 18 : 24 to 3 : 4, or solve a proportion — A : B = C : x — for the missing value. Each result also shows the ratio as a fraction, as a percentage and as each part's share of the total.</p>" +
      "<p>Decimals work too. The tool scales both parts to whole numbers before taking the greatest common divisor, so 0.75 : 1 simplifies to 3 : 4 properly. If the numbers need more than six decimal places to become whole, it says the ratio cannot be simplified reliably rather than pretending.</p>" +
      "<p>The arithmetic runs in your browser and the GCD comes from the same exact integer routine used elsewhere in these tools. If you need a three-part chain such as A : B : C, that is not supported here — split it into pairs.</p>",
    howToUse: [
      { heading: "Choose simplify or solve", text: "Simplify works on A and B alone; solve also needs C and returns x." },
      { heading: "Enter the numbers", text: "Decimals are fine — the tool scales to whole numbers before simplifying." },
      { heading: "Read the simplified ratio", text: "The divisor used is shown so the simplification is checkable." },
      { heading: "In solve mode, check x", text: "A check row multiplies both sides to confirm the proportion holds." },
    ],
    useCases: [
      { title: "Recipe adaptation", text: "Keep a 3 : 4 ratio while changing the batch size." },
      { title: "Scale drawings", text: "Work out a missing dimension from a known ratio." },
      { title: "Sharing a total", text: "See what percentage of A + B each part represents." },
    ],
    faq: [
      { q: "How is the ratio simplified?", a: "Both parts are scaled to whole numbers, then divided by their greatest common divisor — so 0.75 : 1 becomes 75 : 100, then 3 : 4." },
      { q: "Can I enter decimals?", a: "Yes, up to six decimal places. Beyond that the pair cannot be scaled to whole numbers reliably and the simplified row says so." },
      { q: "Does it support three-part ratios like A : B : C?", a: "No. This page works on a pair. Equivalent sharing with three parts can be done by solving two proportions in turn." },
      { q: "What does the share of the total tell me?", a: "Each part as a percentage of A + B, which is what you need when a recipe says 'divide the mixture in the ratio 2 : 3'." },
      { q: "Is my input uploaded?", a: "No. The calculation is local." },
    ],
    relatedTools: ["fraction-calculator", "percentage-calculator", "recipe-scaler", "speed-distance-time-calculator", "unit-converter"],
  },

  "right-triangle-calculator": {
    title: "Right Triangle Calculator",
    desc: "Solve a right triangle from two sides or a side and an angle.",
    icon: "📐",
    category: CATEGORIES.utility,
    seoTitle: "Right Triangle — Free Online Geometry Tool",
    seoDesc: "Solve a right triangle from both legs, a leg and the hypotenuse, or a leg and an angle, with area and perimeter. Runs in your browser — no upload needed.",
    seoKeywords: [
      "right triangle calculator",
      "hypotenuse calculator",
      "pythagorean theorem calculator",
      "right triangle sides and angles",
      "sohcahtoa calculator",
      "leg and angle right triangle",
      "right angled triangle solver",
      "find missing side right triangle",
      "triangle hypotenuse from legs",
      "area of right triangle calculator",
      "right triangle trig calculator",
      "free geometry triangle tool",
    ],
    description:
      "<p>Three ways in: both legs, one leg plus the hypotenuse, or one leg plus an acute angle. You get all three sides, both acute angles, the area and the perimeter.</p>" +
      "<p>Each mode reads only the fields it needs, so leftover numbers in the other boxes are ignored rather than causing an error. Impossible input is caught too — a 'hypotenuse' shorter than a leg is rejected with a sentence explaining which value must be bigger, instead of returning NaN.</p>" +
      "<p>The trigonometry uses the browser's double-precision maths with angles in degrees, and results are rounded to four decimals. This page assumes a right angle; for SSS, SAS, ASA, AAS or SSA use the general triangle calculator, and for line work the slope calculator.</p>",
    howToUse: [
      { heading: "Choose what you know", text: "Both legs, a leg plus the hypotenuse, or a leg plus an acute angle." },
      { heading: "Enter two values", text: "Only the fields for that mode are read." },
      { heading: "Read the full triangle", text: "Three sides, two acute angles, the 90° corner, area and perimeter." },
      { heading: "Try the other mode", text: "Switch mode to solve from a different pair without clearing the form." },
    ],
    useCases: [
      { title: "Hypotenuse from two legs", text: "The classic 3-4-5 case, or any roof and ramp calculation." },
      { title: "Checking a set square", text: "Confirm that a measured triangle really has a right angle." },
      { title: "Trigonometry practice", text: "See the angles that go with a chosen pair of sides." },
    ],
    faq: [
      { q: "Which formula is used?", a: "Pythagoras for the sides (c² = a² + b²) and the usual ratios for the angles: A = atan(a/b) when both legs are known, or asin(a/c) when a leg and the hypotenuse are given." },
      { q: "Why did it reject my hypotenuse?", a: "The hypotenuse is the longest side. If the number you typed as c is shorter than the leg, the triangle cannot exist and the tool says which value is which." },
      { q: "Are angles in degrees or radians?", a: "Degrees. The scientific calculator has a degree/radian switch if you need radians." },
      { q: "Is it accurate?", a: "Double precision internally, four decimals displayed. For a 3-4-5 triangle you get exactly 3, 4, 5 and angles 36.8699° and 53.1301°." },
      { q: "Is anything uploaded?", a: "No. The calculation is local." },
    ],
    relatedTools: ["triangle-calculator", "circle-calculator", "area-calculator", "slope-calculator", "unit-converter", "scientific-calculator"],
  },

  "slope-calculator": {
    title: "Slope Calculator",
    desc: "Get slope, angle, distance and the line equation from two points.",
    icon: "📉",
    category: CATEGORIES.utility,
    seoTitle: "Slope Calculator — Free Two Point Slope",
    seoDesc: "Get slope, angle, distance, midpoint and the line equation from two points, with a proper answer for vertical lines. No upload, everything in your browser only.",
    seoKeywords: [
      "slope calculator two points",
      "slope formula calculator",
      "find the slope between points",
      "line equation from two points",
      "angle of inclination calculator",
      "midpoint and distance calculator",
      "slope intercept form calculator",
      "point slope form calculator",
      "undefined slope calculator",
      "rise over run calculator",
      "free slope calculator online",
      "gradient of a line calculator",
    ],
    description:
      "<p>Enter two points and get everything about the line through them: slope, angle of inclination, the distance between the points, the midpoint, the y-intercept and all three standard equation forms — slope-intercept, point-slope and general.</p>" +
      "<p>Two edge cases are handled honestly. A vertical line has no slope, so the tool reports 'undefined' and gives x = const rather than dividing by zero. Two identical points do not define a line at all, so that is rejected with an explanation.</p>" +
      "<p>The trigonometry and arithmetic run in your browser and nothing is uploaded. For a best-fit line through many points rather than two, use the linear regression calculator — it uses the same notation so the two agree.</p>",
    howToUse: [
      { heading: "Enter both points", text: "x₁ and y₁ for the first, x₂ and y₂ for the second. Negatives are fine." },
      { heading: "Read the slope and angle", text: "m = (y₂ − y₁)/(x₂ − x₁) and the angle is arctan(m) in degrees." },
      { heading: "Pick the equation you need", text: "Slope-intercept, point-slope and general forms are all shown." },
      { heading: "Check the midpoint", text: "Halfway between the points, useful for perpendicular bisectors." },
    ],
    useCases: [
      { title: "Gradient of a ramp", text: "Check that a rise and run stay within an accessibility limit." },
      { title: "Line equations", text: "Get y = mx + b directly from a graph you are reading." },
      { title: "Geometry homework", text: "Slope, angle and distance in one place rather than three formulas." },
    ],
    faq: [
      { q: "What happens with a vertical line?", a: "The slope is undefined because the x values are the same and the formula divides by zero. The tool reports that and gives the line as x = const." },
      { q: "Why two identical points fail?", a: "Any line through a single point will do, so there is no unique answer. The tool asks for two distinct points." },
      { q: "How is the angle measured?", a: "As the angle of inclination from the positive x-axis, between −90° and 90°: arctan of the slope, in degrees." },
      { q: "What is the general form?", a: "m·x − y + b = 0, derived from the slope-intercept form so all three equations describe the same line." },
      { q: "Is my input uploaded?", a: "No. The calculation is local." },
    ],
    relatedTools: ["linear-regression-calculator", "right-triangle-calculator", "coordinate-plane-generator", "quadratic-equation-solver", "triangle-calculator"],
  },

  "speed-distance-time-calculator": {
    title: "Speed Distance Time Calculator",
    desc: "Solve for speed, distance or time from the other two values.",
    icon: "🚗",
    category: CATEGORIES.utility,
    seoTitle: "Speed Distance Time — Free Time Calculator",
    seoDesc: "Solve for speed, distance or time from the other two values, in km/h, mph or m/s and km, miles or metres. Runs in your browser — no upload, no sign-up.",
    seoKeywords: [
      "speed distance time calculator",
      "speed calculator distance and time",
      "time = distance / speed calculator",
      "average speed calculator",
      "mph distance time calculator",
      "travel time calculator km",
      "metres per second converter",
      "how long will the journey take",
      "miles per hour calculator",
      "pace calculator km",
      "free speed calculator online",
      "distance from speed and time",
    ],
    description:
      "<p>Pick which of the three you are solving for — speed, distance or time — enter the other two and get the answer in the units you chose. Time can be typed as h:mm or as decimal hours, and the result shows both forms so '2:45' and '2.75 hours' are never confused.</p>" +
      "<p>Units are handled explicitly: km/h, mph or m/s for speed and km, miles or metres for distance, with conversions using 1 mile = 1.609344 km and 1 m/s = 3.6 km/h. The speed is also restated in km/h so a mixed-unit answer is still readable, and a pace row gives the time per unit distance.</p>" +
      "<p>This is constant-speed arithmetic only: acceleration and stops are not modelled. Everything is calculated in your browser with no upload.</p>",
    howToUse: [
      { heading: "Choose what to solve for", text: "Speed, distance or time — only the other two fields are read." },
      { heading: "Pick the units", text: "Speed and distance units are chosen separately, so mph with kilometres works." },
      { heading: "Enter time as h:mm or hours", text: "2:45 and 2.75 mean the same thing; both parse." },
      { heading: "Read the answer and conversions", text: "The answer appears in your units, plus km/h and a pace row." },
    ],
    useCases: [
      { title: "Journey planning", text: "Work out how long a 420 km drive takes at 110 km/h." },
      { title: "Running pace", text: "Turn a distance and a time into a pace per kilometre." },
      { title: "Physics homework", text: "Check v = d/t with units carried through." },
    ],
    faq: [
      { q: "Does it account for acceleration?", a: "No. This is constant speed: distance = speed × time. For changing speed you need calculus or a graph." },
      { q: "How do I type a time?", a: "Either h:mm such as 2:45, or decimal hours such as 2.75. Both parse, and the answer is shown both ways." },
      { q: "Which mile and which hour?", a: "One mile is 1.609344 km exactly. The time unit is always hours; fractional minutes go in as decimals, so 30 minutes is 0.5." },
      { q: "Why is the pace row useful?", a: "For running and cycling, minutes per kilometre is easier to hold onto than a speed in km/h. It is the same number with the time divided by the distance." },
      { q: "Is my data uploaded?", a: "No. The arithmetic happens in your browser." },
    ],
    relatedTools: ["fuel-economy-calculator", "ratio-calculator", "unit-converter", "calculators", "time-to-seconds"],
  },

  "triangle-calculator": {
    title: "Triangle Calculator",
    desc: "Solve any triangle from SSS, SAS, ASA or AAS with full steps.",
    icon: "🔺",
    category: CATEGORIES.utility,
    seoTitle: "Triangle Calculator — Free SSS SAS Solver",
    seoDesc: "Solve any triangle from SSS, SAS, ASA, AAS or SSA with every side, angle, area and perimeter, and both SSA solutions. No upload, runs in your browser.",
    seoKeywords: [
      "triangle calculator sss sas",
      "solve triangle from sides and angles",
      "law of cosines calculator",
      "law of sines calculator",
      "triangle area sss calculator",
      "ambiguous case ssa calculator",
      "find missing angle of triangle",
      "triangle sides and angles solver",
      "aas asa triangle calculator",
      "triangle perimeter and area",
      "free triangle solver online",
      "oblique triangle calculator",
    ],
    description:
      "<p>Five modes cover the standard congruence patterns: SSS, SAS, ASA, AAS and the ambiguous SSA. You get all three sides, all three angles in degrees, the area and the perimeter.</p>" +
      "<p>SSA is the reason this page exists rather than a plain cosine-rule calculator. Depending on the values, two different triangles can satisfy the same description — so when that happens both solutions are printed, labelled, instead of one being chosen silently. A side too short to reach the base is reported as no solution, and a violated triangle inequality is caught before any trigonometry runs.</p>" +
      "<p>SSS and SAS use the law of cosines, the rest the law of sines with the angles summing to 180°, and the area is ½ab·sin C, which avoids the cancellation Heron's formula can suffer. Everything is computed in your browser.</p>",
    howToUse: [
      { heading: "Choose the mode", text: "SSS, SAS, ASA, AAS or SSA — whichever matches what you know." },
      { heading: "Fill in the known values", text: "Sides are opposite the angle with the same letter: side a opposite angle A." },
      { heading: "Read all the solutions", text: "SSA can return two; both are printed with their sides, angles and areas." },
      { heading: "Check the area and perimeter", text: "Both are given for each solution so you can compare them." },
    ],
    useCases: [
      { title: "Land measurement", text: "Work out a plot area from two sides and the angle between them." },
      { title: "Ambiguous case practice", text: "See when SSA gives two triangles and what they look like numerically." },
      { title: "Checking coursework", text: "Verify all six parts of a triangle you solved by hand." },
    ],
    faq: [
      { q: "Why does SSA give two answers?", a: "Because the side opposite the known angle can swing to either side of the altitude. When b·sin A ≤ a < b the sine rule has two valid supplementary angles for B, and both triangles are real." },
      { q: "When is there no solution?", a: "When a < b·sin A — the side is too short to reach the base — or when the resulting sine would exceed 1. You get a sentence saying so." },
      { q: "Why is the area ½ab·sin C?", a: "It works from any pair of sides with the angle between them and avoids the subtraction Heron's formula does, which can lose precision on sliver-thin triangles." },
      { q: "Are angles in degrees?", a: "Yes, and they are guaranteed to sum to 180° for every solution shown." },
      { q: "How is it different from the right triangle calculator?", a: "This one handles any triangle. The right triangle page is quicker when you already know one angle is 90° because it only needs two inputs." },
    ],
    relatedTools: ["right-triangle-calculator", "area-calculator", "circle-calculator", "slope-calculator", "unit-converter"],
  },

  "volume-calculator": {
    title: "Volume Calculator",
    desc: "Find volumes for a cube, cylinder, cone, sphere and more.",
    icon: "🧊",
    category: CATEGORIES.utility,
    seoTitle: "Volume Calculator — Free Online Volume Tool",
    seoDesc: "Find the volume of a cube, box, cylinder, cone, sphere, hemisphere, pyramid or triangular prism, with surface area. Runs in your browser, with no upload.",
    seoKeywords: [
      "volume calculator online free",
      "cylinder volume calculator",
      "sphere volume calculator",
      "cone volume calculator",
      "cube volume calculator",
      "rectangular box volume",
      "hemisphere volume formula",
      "pyramid volume calculator",
      "triangular prism volume",
      "volume and surface area calculator",
      "litres from cubic metres",
      "free geometry volume tool",
    ],
    description:
      "<p>Eight solids in one table: cube, rectangular box, cylinder, cone, sphere, hemisphere, square pyramid and triangular prism. Choose the shape, enter the dimensions and get the volume with the formula beside it, plus surface area where the shape has a simple one.</p>" +
      "<p>Each shape reads only its own fields, so unused boxes are ignored. Extra rows convert the volume to litres and cubic feet, and both are labelled 'assuming metres were used' because the tool does not convert units for you.</p>" +
      "<p>This is pure geometry — no density, no material weight. If you need to know how many bags of concrete fill a cylinder, the concrete calculator does the ordering arithmetic on top of the volume. Everything runs in your browser with no upload.</p>",
    howToUse: [
      { heading: "Pick a solid", text: "The shape determines which formula runs." },
      { heading: "Enter its dimensions", text: "Side, radius, base and height as the shape needs." },
      { heading: "Read volume and surface area", text: "Each row names the formula it used." },
      { heading: "Check the unit conversions", text: "Litres and cubic feet assume your inputs are metres." },
    ],
    useCases: [
      { title: "Tank capacity", text: "Get the volume of a cylindrical tank, then convert to litres." },
      { title: "Shipping boxes", text: "Compare a box's volume with a courier's volumetric weight rules." },
      { title: "Homework", text: "See the formula beside every answer." },
    ],
    faq: [
      { q: "Does it account for material density?", a: "No. Volume only. Multiply by a density yourself if you need mass — concrete, water and steel all differ by a factor of ten or more." },
      { q: "Why are litres and cubic feet shown?", a: "Because cubic metres are hard to picture. Both conversions assume the dimensions were entered in metres, which is why the rows are labelled that way." },
      { q: "Which surface area is given?", a: "The total surface area where a simple closed form exists — including the flat base on a hemisphere and the curved surface plus base on a cone." },
      { q: "Can it handle a cone with an elliptical base?", a: "No. The cone is circular. Use the tapered shapes in a CAD tool if you need an elliptical frustum." },
      { q: "Is my input uploaded?", a: "No. The formulas are evaluated in your browser." },
    ],
    relatedTools: ["area-calculator", "concrete-calculator", "circle-calculator", "unit-converter", "paint-calculator"],
  },

  "chinese-uppercase-number-converter": {
    title: "Chinese Uppercase Number Converter",
    desc: "Turn digits into Chinese financial uppercase characters.",
    icon: "🀄",
    category: CATEGORIES.converter,
    seoTitle: "Chinese Uppercase Numbers — Free Converter",
    seoDesc: "Turn digits into Chinese financial uppercase characters for RMB amounts, with the 零 and 整 rules applied. Runs in your browser — no upload, no sign-up.",
    seoKeywords: [
      "chinese uppercase number converter",
      "rmb uppercase converter",
      "人民币大写转换",
      "capital chinese numerals",
      "chinese financial numerals generator",
      "convert amount to chinese uppercase",
      "壹贰叁 converter online",
      "chinese invoice amount converter",
      "number to chinese uppercase free",
      "元角分 converter",
      "chinese numeral capitalisation",
      "chinese amount uppercase tool",
    ],
    description:
      "<p>Turn an amount into the uppercase Chinese characters used on invoices and cheques: 壹贰叁肆伍陆柒捌玖 with 拾佰仟 inside the 万 and 亿 sections. The 元 / 角 / 分 breakdown is shown alongside so you can check where each digit landed.</p>" +
      "<p>The rules that trip people up are all applied: runs of zeros collapse to a single 零, a zero section is skipped but still forces a 零 into the next one (100000005 → 壹亿零伍元整), 整 is appended only when both 角 and 分 are zero, and a zero 角 digit with a non-zero 分 gets its own 零 (1.05 → 壹元零伍分).</p>" +
      "<p>Amounts with up to twelve integer digits are accepted; anything at or above 10¹² is refused with a message. The conversion happens in your browser and nothing is uploaded.</p>",
    howToUse: [
      { heading: "Type the amount", text: "Digits with an optional two-decimal part, for example 1234567.89. Commas and ￥ are ignored." },
      { heading: "Read the uppercase form", text: "The first row is the financial uppercase; the rows below show the integer part, 角 and 分 separately." },
      { heading: "Check the rules applied", text: "Look for 零 where a gap was, and 整 only when the decimal part is empty." },
      { heading: "Try the edge cases", text: "0.5 gives 伍角 with no 元, and 1005 gives 壹仟零伍元整." },
    ],
    useCases: [
      { title: "Invoices and receipts", text: "Produce the uppercase amount for the 大写 line on a Chinese invoice." },
      { title: "Cheque writing", text: "Get the capitalised form before writing an amount out by hand." },
      { title: "Checking a printout", text: "Verify that the uppercase on a document matches the digits printed beside it." },
    ],
    faq: [
      { q: "Which convention is used?", a: "The RMB financial uppercase convention: 壹贰叁肆伍陆柒捌玖 for digits, 拾佰仟 for thousands within a section, and 万 / 亿 between sections. The spoken reading (一百零五) is a different convention and is not produced." },
      { q: "Why does 0.5 come out as 伍角 rather than 零元伍角?", a: "In financial writing 元 is dropped when the whole part is zero. That is the normal form on a cheque or invoice." },
      { q: "When is 整 added?", a: "Only when both 角 and 分 are zero. 1005 → 壹仟零伍元整, but 1005.5 → 壹仟零伍元伍角 with no 整." },
      { q: "What is the largest amount?", a: "Under 10¹² — twelve integer digits. Above that the section names run out at 亿 and the tool refuses rather than producing a wrong answer." },
      { q: "Is my amount uploaded?", a: "No. The conversion is local arithmetic on the digits you type." },
    ],
    relatedTools: ["roman-numeral", "radix-converter", "significant-figures-calculator", "unit-converter", "calculators"],
  },

  "equation-editor": {
    title: "Equation Editor",
    desc: "Write an equation, preview it, and copy it as MathML or LaTeX.",
    icon: "✏️",
    category: CATEGORIES.utility,
    seoTitle: "Equation Editor — Free Online Math Editor",
    seoDesc: "Write LaTeX in a plain editor, preview the equation live and copy it out as MathML for your page. Runs in your browser — no upload, and no sign-up needed.",
    seoKeywords: [
      "equation editor online free",
      "latex editor with preview",
      "mathml editor online",
      "type math equations online",
      "latex to mathml editor",
      "equation writer free browser",
      "math equation preview tool",
      "quadratic formula latex template",
      "live latex preview math",
      "free equation editor no signup",
      "math editor for web pages",
      "formula editor online",
    ],
    description:
      "<p>An editor rather than a WYSIWYG palette: type LaTeX on the left, see the rendered equation underneath and copy the MathML on the right. Ten templates — fraction, roots, powers, subscripts, the quadratic formula, an integral, a summation, a matrix and a cases block — fill in the syntax so you are not typing backslashes from memory.</p>" +
      "<p>The preview is real MathML rendered by the browser, so you are checking what a reader will see rather than an approximation. It renders natively in Chrome 109+, Safari and Firefox; very old browsers show nothing, which is stated on the page rather than left to chance.</p>" +
      "<p>The output is the MathML element itself, pasteable straight into an HTML document. Everything runs in your browser — no upload, no account.</p>",
    howToUse: [
      { heading: "Pick a template or start typing", text: "The template chips replace the source box with a working example — copy anything you want to keep first." },
      { heading: "Edit the LaTeX", text: "Anything in the supported subset converts: fractions, roots, scripts, Greek letters, delimiters, cases and matrices." },
      { heading: "Check the preview", text: "The rendered equation appears under the boxes, produced from the MathML that was generated." },
      { heading: "Copy the output", text: "The right-hand box holds a complete <math> element you can paste into a page." },
    ],
    useCases: [
      { title: "Blog posts and docs", text: "Write an equation once as LaTeX and paste MathML into a static site that does not load MathJax." },
      { title: "Handouts", text: "Preview the formula before putting it on a worksheet." },
      { title: "Learning the syntax", text: "Start from a template and edit it to see how the markup behaves." },
    ],
    faq: [
      { q: "Is this WYSIWYG?", a: "No. You type LaTeX and see a rendered preview. A palette editor that manipulates a structure tree is a bigger piece of software and would not let you paste existing LaTeX." },
      { q: "Which LaTeX is supported?", a: "A published subset: fractions, roots, super- and subscripts, Greek letters, common operators, function names, \\text, delimiters and the cases, pmatrix, bmatrix, matrix and aligned environments. No packages or macro definitions." },
      { q: "Why does my preview look empty?", a: "MathML needs a browser that renders it natively — Chrome 109+, Safari or Firefox. Very old browsers show nothing; the MathML text is still in the output box." },
      { q: "Can I get LaTeX back out?", a: "The box you type in is the LaTeX, so it is already there. If you need to convert LaTeX in bulk, the LaTeX to MathML converter takes one expression per line." },
      { q: "Is anything uploaded?", a: "No. Conversion runs entirely in your browser." },
    ],
    relatedTools: ["latex-to-mathml-converter", "markdown", "math-worksheet-generator", "content-studio", "text-formatter"],
  },

  "fraction-calculator": {
    title: "Fraction Calculator",
    desc: "Add, subtract, multiply and divide fractions with exact results.",
    icon: "🔹",
    category: CATEGORIES.utility,
    seoTitle: "Fraction Calculator — Free Step by Step",
    seoDesc: "Add, subtract, multiply and divide fractions with exact BigInt arithmetic, mixed numbers and a decimal row. Runs in your browser — no upload, no sign-up.",
    seoKeywords: [
      "fraction calculator online free",
      "adding fractions calculator",
      "divide fractions calculator",
      "fraction to decimal converter",
      "mixed number calculator",
      "simplify fractions calculator",
      "exact fraction arithmetic",
      "fraction calculator with steps",
      "multiply fractions online",
      "subtract fractions calculator",
      "free fraction calculator no signup",
      "fraction operations solver",
    ],
    description:
      "<p>Add, subtract, multiply and divide fractions with exact results. Behind the scenes everything is integer arithmetic on BigInt, so 1/3 + 1/6 is exactly 1/2 rather than 0.49999999999999994.</p>" +
      "<p>Each input accepts a fraction (3/4), a mixed number (2 1/2) or a decimal (0.75), and the result is shown four ways: the exact improper fraction, the mixed number, a decimal expansion and whether that expansion terminates. Division by a zero fraction is caught and reported rather than producing infinity.</p>" +
      "<p>The working is printed below the table: the cross-multiplied numerator and denominator before the greatest common divisor is applied. Everything runs in your browser and nothing is uploaded.</p>",
    howToUse: [
      { heading: "Enter the first fraction", text: "Use 1/3, 2 1/2 or 0.75 — all three forms are parsed into the same exact value." },
      { heading: "Choose the operation", text: "Add, subtract, multiply or divide." },
      { heading: "Enter the second fraction", text: "Same formats. The result appears immediately." },
      { heading: "Read all four forms", text: "Exact fraction, mixed number, decimal and whether the decimal terminates." },
    ],
    useCases: [
      { title: "Recipe maths", text: "Halve 3/4 cup and add it to 1/3 cup without converting to decimals." },
      { title: "Homework", text: "Check the simplified answer and see the cross-multiplication step." },
      { title: "Checking a decimal", text: "Turn 0.375 into 3/8 exactly rather than approximately." },
    ],
    faq: [
      { q: "Are the results exact?", a: "Yes. All arithmetic uses BigInt integers, so no floating point error enters. Only the decimal row is truncated, and at ten decimal places." },
      { q: "Why is the decimal called repeating?", a: "If the reduced denominator has a prime factor other than 2 or 5 the expansion never terminates, so it is cut at ten places and flagged." },
      { q: "How do I enter a mixed number?", a: "With a space: 2 1/2 means two and a half. A bare 1/2 is a proper fraction." },
      { q: "What happens if I divide by zero?", a: "The second fraction being 0 makes the quotient undefined, and the tool says so instead of printing Infinity." },
      { q: "Is anything uploaded?", a: "No. The calculation is local." },
    ],
    relatedTools: ["ratio-calculator", "percentage-calculator", "scientific-notation-converter", "significant-figures-calculator", "long-division-calculator", "calculators"],
  },

  "gcd-lcm-calculator": {
    title: "GCD and LCM Calculator",
    desc: "Find the greatest common divisor and least common multiple.",
    icon: "🔗",
    category: CATEGORIES.utility,
    seoTitle: "GCD and LCM Calculator — Free Online Tool",
    seoDesc: "Find the greatest common divisor and least common multiple of up to four numbers, with Euclid's steps shown. Runs in your browser — no upload, no sign-up.",
    seoKeywords: [
      "gcd calculator",
      "lcm calculator",
      "greatest common divisor calculator",
      "least common multiple calculator",
      "gcd and lcm of 3 numbers",
      "euclidean algorithm calculator",
      "hcf calculator online",
      "gcd lcm with steps",
      "find lcm of 4 numbers",
      "greatest common factor tool",
      "free gcd lcm calculator",
      "hcf and lcm calculator",
    ],
    description:
      "<p>Enter two to four whole numbers and get both the greatest common divisor and the least common multiple. Euclid's algorithm is printed step by step under the result, so the working is visible rather than implied.</p>" +
      "<p>The LCM is computed as a ÷ gcd × b with the division first — that ordering keeps the intermediate value small and the answer exact. If the LCM would exceed 10¹⁵ the row says so instead of showing a rounded or wrong number.</p>" +
      "<p>Decimals are rejected with a message, because a GCD only means something for integers. Everything runs in your browser and nothing is uploaded.</p>",
    howToUse: [
      { heading: "Enter two numbers", text: "Add a third and fourth if you need them — the GCD and LCM extend to all the values entered." },
      { heading: "Read both answers", text: "The GCD is the largest number dividing all of them; the LCM is the smallest positive number they all divide." },
      { heading: "Follow Euclid's steps", text: "The footnote shows each remainder step for the first two numbers." },
      { heading: "Check the product rule", text: "For two numbers, gcd × lcm equals the product — the result row confirms it." },
    ],
    useCases: [
      { title: "Simplifying fractions", text: "Divide numerator and denominator by their GCD to reduce in one step." },
      { title: "Common denominators", text: "The LCM of two denominators is the least common denominator." },
      { title: "Scheduling problems", text: "Find when two repeating events next coincide." },
    ],
    faq: [
      { q: "What is the difference between GCD and LCM?", a: "The GCD is the largest number that divides all the inputs; the LCM is the smallest number that all the inputs divide. For 12 and 18 they are 6 and 36." },
      { q: "Does it work with more than two numbers?", a: "Yes, up to four. The GCD of a list is the GCD of the running GCD, and the LCM works the same way." },
      { q: "Why are decimals rejected?", a: "A divisor only makes sense for integers. Scale the decimals to whole numbers first, find the GCD, then divide back." },
      { q: "What happens if the LCM is huge?", a: "Above 10¹⁵ the exact value stops being representable and the row says it is too large to display instead of showing an approximation." },
      { q: "Is my input uploaded?", a: "No. The arithmetic is local." },
    ],
    relatedTools: ["prime-factorization-calculator", "fraction-calculator", "long-division-calculator", "permutation-combination-calculator", "calculators"],
  },

  "latex-to-mathml-converter": {
    title: "LaTeX to MathML Converter",
    desc: "Convert LaTeX math markup into MathML that browsers render.",
    icon: "🧮",
    category: CATEGORIES.converter,
    seoTitle: "LaTeX to MathML — Free Online Converter",
    seoDesc: "Convert LaTeX math markup into MathML that browsers render natively, one expression per line, with warnings for unsupported commands. No upload at all.",
    seoKeywords: [
      "latex to mathml converter",
      "convert latex to mathml online",
      "mathml generator free",
      "latex math to markup",
      "mathml for web pages converter",
      "latex to html math",
      "mathml code generator",
      "convert formula to mathml",
      "latex to mathml no signup",
      "mathml output from latex",
      "free math markup converter",
      "latex equation to mathml",
    ],
    description:
      "<p>Paste LaTeX math markup and get MathML that browsers render natively — no MathJax, no KaTeX, no JavaScript shipped to your readers. One expression per line, and the supported subset is listed on the page so there are no surprises.</p>" +
      "<p>Anything outside the subset is handled honestly: an unrecognised command is emitted as visible text and listed in a warning block under the output, so you can see exactly what did not convert rather than finding a silently missing symbol. Nested braces, `\\frac`, `\\sqrt[n]`, super- and subscripts, Greek letters, delimiters and the `cases`, `pmatrix` and `bmatrix` environments all round-trip properly.</p>" +
      "<p>The conversion runs in your browser and nothing is uploaded. There is no `\\usepackage` support and no macro definitions — this is a converter for the subset listed above.</p>",
    howToUse: [
      { heading: "Paste one expression per line", text: "Each line becomes its own <math> element in the output." },
      { heading: "Read the MathML", text: "The output box holds complete <math> elements ready to paste into a page." },
      { heading: "Check the warnings", text: "Unrecognised commands are listed underneath and were emitted as plain text." },
      { heading: "Copy or download", text: "Copy the MathML into your template, or download it as a .mathml file." },
    ],
    useCases: [
      { title: "Static site math", text: "Generate MathML once instead of loading a client-side math renderer." },
      { title: "Documentation", text: "Put equations in a Markdown pipeline that accepts inline HTML." },
      { title: "Checking coverage", text: "See which commands in an existing document fall outside the subset." },
    ],
    faq: [
      { q: "Do I need MathJax on my page?", a: "No. MathML is rendered natively by Chrome 109+, Safari and Firefox, which is the whole point of converting rather than shipping a renderer." },
      { q: "Which LaTeX commands are supported?", a: "The published subset: fractions, roots, scripts, Greek letters, the common operators, function names, \\text and the matrix-like environments. Anything else is listed as a warning." },
      { q: "Are macros or packages supported?", a: "No. \\usepackage, \\newcommand and custom definitions are outside scope — this is a converter for the listed commands, not a TeX engine." },
      { q: "Is anything uploaded?", a: "No. The parser runs entirely in your browser." },
      { q: "What happens to an unknown command?", a: "It is written into the MathML as a visible <mtext> and pushed to the warnings list, so nothing disappears silently." },
    ],
    relatedTools: ["equation-editor", "markdown", "content-studio", "math-worksheet-generator", "text-formatter"],
  },

  "long-division-calculator": {
    title: "Long Division Calculator",
    desc: "See every step of a long division with remainder and decimal.",
    icon: "➗",
    category: CATEGORIES.utility,
    seoTitle: "Long Division Calculator — Free with Steps",
    seoDesc: "See every long division step with the running remainder, plus the decimal expansion and whether it divides exactly. Free, in your browser, with no upload.",
    seoKeywords: [
      "long division calculator with steps",
      "show long division working",
      "division with remainder calculator",
      "long division table",
      "divide step by step online",
      "long division decimal expansion",
      "quotient and remainder calculator",
      "long division worksheet help",
      "free long division solver",
      "long division online free",
      "integer division calculator",
      "long division with decimals",
    ],
    description:
      "<p>Enter a dividend and a divisor and see the division worked digit by digit. Each row of the table shows the digit being brought down, how many whole divisors fit, what was subtracted and what is left, exactly as you would write it on paper.</p>" +
      "<p>You get the quotient, the remainder, whether the division is exact, and a decimal expansion continued to ten places when it is not. All of it is BigInt integer arithmetic, so a twenty-digit dividend stays exact where a floating point attempt would already have lost digits.</p>" +
      "<p>The tool takes whole numbers only: a decimal dividend is refused with a pointer to the fraction calculator, which is the right tool for that. Everything runs in your browser and nothing is uploaded.</p>",
    howToUse: [
      { heading: "Enter the dividend", text: "The number being divided. Whole numbers only." },
      { heading: "Enter the divisor", text: "The number you are dividing by. Zero is rejected." },
      { heading: "Read quotient and remainder", text: "Both are shown, with a plain statement about whether the division is exact." },
      { heading: "Follow the step table", text: "One row per digit, with the running remainder in the last column." },
    ],
    useCases: [
      { title: "Homework help", text: "Compare your written working with the step table." },
      { title: "Checking a remainder", text: "Get the exact remainder and the decimal continuation in one place." },
      { title: "Teaching the method", text: "Walk through one digit at a time on a projector." },
    ],
    faq: [
      { q: "Can I divide decimals?", a: "No. The dividend and divisor must be whole numbers; for decimals use the fraction calculator, which is exact in a different way." },
      { q: "How many decimal places are shown?", a: "Up to ten, and only when the division is not exact. The row above says which case applies." },
      { q: "Does it show the repeating part?", a: "No. The decimal is truncated at ten places and flagged as a continuation, not analysed for periodicity." },
      { q: "Why is the divisor capped?", a: "It is not — but a zero divisor is undefined and is rejected with a message rather than an exception." },
      { q: "Is my input uploaded?", a: "No. All arithmetic is local BigInt work." },
    ],
    relatedTools: ["gcd-lcm-calculator", "fraction-calculator", "prime-factorization-calculator", "math-worksheet-generator", "multiplication-chart", "percentage-calculator"],
  },

  "permutation-combination-calculator": {
    title: "Permutation & Combination Calculator",
    desc: "Compare permutations and combinations with formulas shown.",
    icon: "🎲",
    category: CATEGORIES.utility,
    seoTitle: "Permutations & Combinations — Free Tool",
    seoDesc: "Compare permutations and combinations for any n and r, with exact BigInt counts and the formula beside each. Runs in your browser — no upload needed at all.",
    seoKeywords: [
      "permutation combination calculator",
      "npr ncr calculator",
      "choose k from n calculator",
      "permutations calculator with formula",
      "combinations calculator exact",
      "factorial combination calculator",
      "how many combinations of 52 cards",
      "ncr calculator online free",
      "permutation formula calculator",
      "count arrangements calculator",
      "free combinatorics calculator",
      "combination and permutation tool",
    ],
    description:
      "<p>Enter n and r and get both counts side by side — P(n, r) where order matters and C(n, r) where it does not — with the formula each one came from and n! for context.</p>" +
      "<p>Both are computed with BigInt, so C(52, 5) is exactly 2598960 and a 30-digit binomial coefficient comes out to the last digit instead of a rounded double. Results longer than thirty digits are shown in scientific notation with the total digit count so the size is still visible.</p>" +
      "<p>The relation P ÷ C = r! is shown as a final row, which is the quickest way to remember why permutations are always the larger number. Values of r above n are rejected with an explanation.</p>",
    howToUse: [
      { heading: "Enter n", text: "How many items you are choosing from." },
      { heading: "Enter r", text: "How many you are choosing. It cannot be larger than n." },
      { heading: "Compare the two counts", text: "P(n, r) counts arrangements, C(n, r) counts selections — the formulas are printed beside them." },
      { heading: "Check the ratio", text: "P ÷ C equals r!, which is how many ways each selection can be ordered." },
    ],
    useCases: [
      { title: "Card probability", text: "Get C(52, 5) = 2598960 for the number of poker hands." },
      { title: "Seating arrangements", text: "Count how many ways a group can be arranged in a row." },
      { title: "Password rules", text: "Compare ordered permutations with unordered combinations for a set of symbols." },
    ],
    faq: [
      { q: "What is the difference between a permutation and a combination?", a: "A permutation counts arrangements where order matters (AB and BA are different); a combination counts selections where it does not (AB and BA are the same). P is always r! times C for the same n and r." },
      { q: "How large can n be?", a: "1000. Beyond that the factorial has thousands of digits, the exact value stops being meaningful on a screen, and the display switches to scientific notation with a digit count above 30 digits." },
      { q: "Are the results exact?", a: "Yes — BigInt arithmetic throughout, with the division done at each step for combinations so the intermediate values stay integers." },
      { q: "Why is r = 0 allowed?", a: "There is exactly one way to choose nothing, so C(n, 0) = 1 and P(n, 0) = 1. That is a genuine convention, not an edge case to hide." },
      { q: "Is anything uploaded?", a: "No. The calculation is local." },
    ],
    relatedTools: ["probability-distribution-calculator", "prime-factorization-calculator", "gcd-lcm-calculator", "math-worksheet-generator", "calculators"],
  },

  "prime-factorization-calculator": {
    title: "Prime Factorization Calculator",
    desc: "Factor any number into primes with a factor tree and check primes.",
    icon: "🧿",
    category: CATEGORIES.utility,
    seoTitle: "Prime Factorization — Free Factorizer",
    seoDesc: "Factor any number up to 10 to the 12th into primes, with a factor tree, a primality check and the divisor sum. Runs in your browser — no upload needed.",
    seoKeywords: [
      "prime factorization calculator",
      "factor tree calculator",
      "prime factor finder online",
      "is it prime calculator",
      "factorize number online free",
      "divisors from factorisation",
      "trial division tool",
      "prime decomposition calculator",
      "factor number with steps",
      "is 104729 prime",
      "free factor calculator no signup",
      "prime factorisation solver",
    ],
    description:
      "<p>Enter a number and see it broken into primes — as powers (2³ × 3² × 5) and expanded (2 × 2 × 2 × 3 × 3 × 5) — with a text factor tree, a primality check and the sum of all its divisors derived from the factorisation.</p>" +
      "<p>Trial division runs by 6k ± 1 after pulling out twos and threes, which is enough to reach √n quickly for anything under 10¹². Numbers above that are refused with an explanation: a prime just below the limit already needs thousands of divisions, and letting the page hang would be worse than saying no.</p>" +
      "<p>Everything runs in your browser, so a large number you would rather not share stays with you.</p>",
    howToUse: [
      { heading: "Enter a whole number", text: "Two or more, below 10¹². 0 and 1 have no prime factorisation and are rejected." },
      { heading: "Read the power form", text: "The first row is the standard notation with exponents." },
      { heading: "Check primality", text: "A number that survives trial division to √n is reported as prime, with the factors shown to prove it." },
      { heading: "Follow the factor tree", text: "The tree row walks down to 1 one division at a time." },
    ],
    useCases: [
      { title: "Simplifying fractions", text: "Get the prime factors, then cancel them against the denominator." },
      { title: "Checking a claim", text: "Verify whether an advertised 'prime' asset number really is prime." },
      { title: "Learning the method", text: "See the order the divisions happen in." },
    ],
    faq: [
      { q: "What is the upper limit?", a: "10¹². Above that trial division takes too long to be practical and the tool tells you why rather than hanging. A big prime just below the limit already needs tens of thousands of divisions." },
      { q: "How do I know the answer is right?", a: "Multiply the factors back — the expanded row lists every factor separately, and the product equals the original number." },
      { q: "Is a probabilistic prime test used?", a: "No. Because trial division runs to √n by definition, a number with no factors below that is prime — no separate test is needed and none is used." },
      { q: "Why does 1 give an error?", a: "1 has no prime factorisation: the empty product is a convention this tool does not display, so it asks for a number of 2 or more." },
      { q: "Is the number uploaded?", a: "No. The factorisation is computed in your browser." },
    ],
    relatedTools: ["gcd-lcm-calculator", "scientific-notation-converter", "long-division-calculator", "permutation-combination-calculator", "calculators"],
  },

  "probability-distribution-calculator": {
    title: "Probability Distribution Calculator",
    desc: "Binomial, Poisson and normal probabilities with mean and variance.",
    icon: "🎯",
    category: CATEGORIES.utility,
    seoTitle: "Probability Distribution — Free Calculator",
    seoDesc: "Binomial, Poisson and normal probabilities with cumulative values, mean, variance and standard deviation. Runs in your browser — no upload, no sign-up.",
    seoKeywords: [
      "probability distribution calculator",
      "binomial probability calculator",
      "poisson distribution calculator",
      "normal distribution calculator",
      "cumulative probability calculator",
      "p x = k binomial formula",
      "mean and variance of binomial",
      "normal cdf calculator online",
      "z score from probability",
      "probability calculator free",
      "poisson cdf calculator",
      "distribution mean variance tool",
    ],
    description:
      "<p>Three distributions in one calculator. Binomial: enter n, p and k for the exact probability, both tails, the mean np, the variance np(1−p) and the standard deviation. Poisson: enter λ and k for the same set with mean and variance both equal to λ. Normal: enter μ, σ and x for either tail, the z score and the spread.</p>" +
      "<p>It also tells you when the normal approximation is not trustworthy — fewer than five expected successes or failures — and refuses a binomial n above 2000 rather than summing slowly and inaccurately. Probabilities are computed in log space so P(X = 500) for n = 1000 stays finite instead of underflowing to zero.</p>" +
      "<p>The normal CDF uses the Abramowitz and Stegun 7.1.26 erf approximation, accurate to about 1.5e-7, which is stated on the page. Everything runs in your browser with no upload.</p>",
    howToUse: [
      { heading: "Pick the distribution", text: "Binomial, Poisson or normal — only that distribution's fields are read." },
      { heading: "Enter the parameters", text: "n and p, or λ, or μ and σ." },
      { heading: "Enter k or x", text: "The value whose probability you want." },
      { heading: "Read both tails", text: "P(X = k), P(X ≤ k) and P(X ≥ k) for the discrete ones; both tails and z for the normal." },
    ],
    useCases: [
      { title: "Coin and dice problems", text: "P(X = 10) for 20 fair coin flips." },
      { title: "Call arrival models", text: "Poisson probabilities for a queue with an average of three arrivals an hour." },
      { title: "Test scores", text: "Find the share of a normal distribution above a threshold." },
    ],
    faq: [
      { q: "Why is binomial n capped at 2000?", a: "Above that the direct sum gets slow and the normal approximation is both faster and accurate enough — the page tells you so instead of silently switching methods." },
      { q: "How accurate is the normal CDF?", a: "The Abramowitz and Stegun 7.1.26 erf approximation is accurate to about 1.5e-7 over the whole range. Results are printed to eight decimals, so the last two digits are the approximation's limit rather than the arithmetic's." },
      { q: "Does it handle the continuity correction?", a: "No. The probabilities are exact for the discrete distributions and the normal row is for a genuinely continuous variable — mixing the two is a decision you should make deliberately." },
      { q: "Why does P(X = k) show 0 for big n?", a: "It should not — the log-space computation keeps it finite. If it shows 0 the probability really is below about 1e-308, which is the smallest positive double." },
      { q: "Is anything uploaded?", a: "No. The computation is local." },
    ],
    relatedTools: ["ab-test-significance-calculator", "survey-sample-size-calculator", "permutation-combination-calculator", "standard-deviation-percentile-calculator", "percentage-calculator", "calculators"],
  },

  "scientific-notation-converter": {
    title: "Scientific Notation Converter",
    desc: "Switch between decimals, scientific and E notation both ways.",
    icon: "🔬",
    category: CATEGORIES.converter,
    seoTitle: "Scientific Notation — Free Online Converter",
    seoDesc: "Convert between plain decimals, scientific notation and E notation in both directions, with the significant digits you choose. No upload, runs in your browser.",
    seoKeywords: [
      "scientific notation converter",
      "decimal to scientific notation",
      "e notation converter",
      "standard form calculator",
      "convert 0.00042 to scientific",
      "scientific to decimal converter",
      "exponent notation converter free",
      "mantissa and exponent calculator",
      "scientific notation formatter",
      "convert number to power of ten",
      "free scientific notation tool",
      "e notation to decimal",
    ],
    description:
      "<p>Paste a number in any of the three common forms — plain decimal, scientific (6.02 × 10^23) or E notation (6.02e23) — and see it in all of them. You choose how many significant digits to show, and the mantissa and exponent are reported separately.</p>" +
      "<p>The input is parsed as a string, not through Number(): the pattern is split into mantissa and exponent directly so a long decimal keeps its digits on screen. The precision note tells you when the input has more than the fifteen-odd significant digits a double can actually hold, which is the honest limit of any JavaScript calculator.</p>" +
      "<p>Everything runs in your browser and nothing is uploaded.</p>",
    howToUse: [
      { heading: "Paste the number", text: "Any format works — 0.00042, 4.2 × 10^-4 or 4.2e-4." },
      { heading: "Set the digit count", text: "One to fifteen significant digits for the output." },
      { heading: "Read all three forms", text: "Scientific, E notation and plain decimal appear together, with the mantissa and exponent." },
      { heading: "Check the precision note", text: "It warns when the input has more digits than a double can hold exactly." },
    ],
    useCases: [
      { title: "Lab reports", text: "Convert a measured value into scientific notation with the right number of digits." },
      { title: "Checking a display", text: "See what 4.2e-4 means as a decimal before trusting it in a spreadsheet." },
      { title: "Homogeneous code", text: "Turn a long digit string into E notation for a config file." },
    ],
    faq: [
      { q: "What is the difference between scientific and E notation?", a: "They are the same number. 6.02 × 10^23 is the typeset form and 6.02e23 is the plain-text form used in code and calculators." },
      { q: "Why does it warn about precision?", a: "JavaScript numbers are IEEE doubles with about 15–17 significant digits. A 25-digit input cannot be represented exactly, and the note tells you when you are past that line." },
      { q: "Does it accept a negative exponent?", a: "Yes — 4.2e-4 and 4.2 × 10^-4 both parse, as does a leading minus sign on the mantissa." },
      { q: "Can I round to a fixed number of digits?", a: "Yes, the significant digits field controls the mantissa length in the output. The plain decimal row shows what the browser would print." },
      { q: "Is my number uploaded?", a: "No. Parsing and formatting are local." },
    ],
    relatedTools: ["significant-figures-calculator", "chinese-uppercase-number-converter", "fraction-calculator", "radix-converter", "byte-converter", "calculators"],
  },

  "significant-figures-calculator": {
    title: "Significant Figures Calculator",
    desc: "Count significant figures and round a value to N sig figs.",
    icon: "🔍",
    category: CATEGORIES.utility,
    seoTitle: "Significant Figures — Free Sig Fig Counter",
    seoDesc: "Count significant figures in a value and round it to any number of sig figs, with the trailing-zero rule stated. Runs in your browser — no upload needed.",
    seoKeywords: [
      "significant figures calculator",
      "sig fig counter online",
      "round to significant figures",
      "how many significant figures",
      "sig fig rules calculator",
      "rounding to sig figs free",
      "trailing zeros significant",
      "significant digits checker",
      "sig fig rounder with steps",
      "count sig figs in 0.00450",
      "free sig fig tool",
      "significant figure counter",
    ],
    description:
      "<p>Type a value and see how many significant figures it has, then round it to any number you like. The input is read as text rather than as a number, because 1.230 and 1.23 are the same number but have four and three significant figures — parsing to a double would throw the difference away.</p>" +
      "<p>The tool says which rule it applied, since two conventions exist: with a decimal point every digit from the first non-zero onwards counts and trailing zeros are significant; without a decimal point, trailing zeros are not. Rounding works on the digit string so the zeros that carry the precision stay in the answer — 100.0 rounded to four figures is 100.0, not 100.</p>" +
      "<p>The calculation is local, nothing is uploaded, and measurement uncertainty is a separate question this tool does not attempt.</p>",
    howToUse: [
      { heading: "Type the value", text: "As a string, exactly as written — the trailing zeros are the information being counted." },
      { heading: "Read the count", text: "The number of significant figures and which rule produced it." },
      { heading: "Choose a target", text: "Round to N significant figures, one to fifteen." },
      { heading: "Check the rounded value", text: "Trailing zeros are kept, and the count of the result is shown so you can confirm it." },
    ],
    useCases: [
      { title: "Lab reports", text: "Round measurements to the precision your instrument supports." },
      { title: "Homework", text: "Check a sig-fig answer and see which rule was applied." },
      { title: "Checking an exam answer", text: "Confirm that 0.00450 has three significant figures, not two or five." },
    ],
    faq: [
      { q: "How are trailing zeros treated?", a: "With a decimal point they count: 1.2300 has five. Without one they do not: 1200 has two. The result row names the rule that was used." },
      { q: "Why does the tool need a string?", a: "Because 1.230 and 1.23 are indistinguishable as numbers. Only the written form says how many digits were measured." },
      { q: "Does it handle scientific notation?", a: "Yes. In 1.230e5 the mantissa carries the significant figures, which is why scientific notation is the unambiguous way to write precision." },
      { q: "Does it assess measurement uncertainty?", a: "No. Sig figs are a bookkeeping convention, not an uncertainty analysis. Propagation of error needs the uncertainties in each input." },
      { q: "Is my value uploaded?", a: "No. The counting and rounding run in your browser." },
    ],
    relatedTools: ["scientific-notation-converter", "fraction-calculator", "standard-deviation-percentile-calculator", "percentage-calculator", "calculators"],
  },

  "standard-deviation-percentile-calculator": {
    title: "Standard Deviation & Percentile",
    desc: "Get mean, standard deviation, quartiles and percentile from data.",
    icon: "📊",
    category: CATEGORIES.utility,
    seoTitle: "Standard Deviation — Free Online Calculator",
    seoDesc: "Get mean, standard deviation, variance, quartiles and the percentile rank of any value, with sample or population divisor. No upload, in your browser.",
    seoKeywords: [
      "standard deviation calculator",
      "percentile rank calculator",
      "mean and standard deviation calculator",
      "sample vs population sd",
      "quartile calculator online",
      "variance calculator free",
      "percentile calculator from data",
      "z score from mean and sd",
      "iqr and outlier fences",
      "statistics calculator free online",
      "free standard deviation tool",
      "descriptive statistics calculator",
    ],
    description:
      "<p>Paste a list of numbers and get the full descriptive summary: mean, standard deviation, variance, minimum, the three quartiles, maximum, the interquartile range, the Tukey fences and any outliers. A toggle switches the divisor between n − 1 for a sample and n for a population, and the report names which one was used.</p>" +
      "<p>Enter a value in the second field and you also get its percentile rank and z score — the percentile is defined as (count below + 0.5 × count equal) / n × 100, which is the convention that matches the quartiles and the box plot on this site.</p>" +
      "<p>The data stays in your browser and nothing is uploaded. This is for raw observations: grouped data in a frequency table has to be expanded first, and that limitation is stated rather than papered over.</p>",
    howToUse: [
      { heading: "Paste your numbers", text: "Separated by commas, spaces or new lines." },
      { heading: "Choose the divisor", text: "Leave the box unticked for a sample (n − 1). Tick it for a population (n)." },
      { heading: "Read the summary", text: "Mean, standard deviation, variance, quartiles, fences and outliers." },
      { heading: "Ask for a percentile", text: "Put a value in the second field to get its percentile rank and z score." },
    ],
    useCases: [
      { title: "Test results", text: "Summarise a class's scores and see where one student sits." },
      { title: "Quality control", text: "Get the spread of measurements and flag outliers beyond the Tukey fences." },
      { title: "Before a histogram", text: "Check the quartiles first, then bin the data with the histogram maker." },
    ],
    faq: [
      { q: "Sample or population standard deviation?", a: "Use n − 1 when the numbers are a sample from something larger, and n when they are the whole set. The report always says which divisor it used." },
      { q: "How is the percentile defined?", a: "(count below + 0.5 × count equal) / n × 100 — the midpoint convention, which is the one that keeps percentiles consistent with the quartiles shown in the same report." },
      { q: "Do the quartiles match Excel?", a: "Yes, they use linear interpolation between order statistics, the same rule as QUARTILE.INC." },
      { q: "Can I use grouped data?", a: "No. A frequency table has to be expanded into individual values first; the calculation assumes every row is one observation." },
      { q: "Is my data uploaded?", a: "No. Everything runs in your browser." },
    ],
    relatedTools: ["histogram-maker", "box-plot-maker", "probability-distribution-calculator", "weighted-average-calculator", "linear-regression-calculator", "calculators"],
  },

  "coordinate-plane-generator": {
    title: "Coordinate Plane Generator",
    desc: "Generate a printable coordinate grid with axes and numbered ticks.",
    icon: "🗺️",
    category: CATEGORIES.generator,
    seoTitle: "Coordinate Plane — Free Printable Grid",
    seoDesc: "Generate a printable coordinate grid with your own range, grid step, axes and numbered ticks, plus optional plotted points. No upload, in your browser.",
    seoKeywords: [
      "coordinate plane generator",
      "printable coordinate grid",
      "blank graph paper generator",
      "cartesian plane printable",
      "numbered coordinate grid pdf",
      "xy axis printable free",
      "graph paper with axes",
      "coordinate grid maker online",
      "printable maths grid",
      "free coordinate plane template",
      "plot points on a grid",
      "cartesian grid generator",
    ],
    description:
      "<p>Choose a range for x and y, a grid step, and whether you want the grid lines — then download or print a coordinate plane with numbered ticks and labelled axes. You can also list points to plot, with optional labels.</p>" +
      "<p>The step has to divide the range evenly, and the tool refuses when it does not: the grid would stop short of the edge and every reading would be off by a constant. It also refuses more than sixty grid lines, because the labels would overlap and the sheet would be unusable.</p>" +
      "<p>The output is a self-contained SVG generated in your browser, so it prints at any size and the file has no linked font or image. It draws the grid, the axes and the points you give it — there is no expression parser, so no curves or function plots.</p>",
    howToUse: [
      { heading: "Set the ranges", text: "min and max for both axes — negatives are fine and the origin is drawn heavier than the other lines." },
      { heading: "Choose a grid step", text: "It must divide each range evenly; the tool tells you when it does not." },
      { heading: "Add points if you want", text: "One per line as x y label. Points outside the range are skipped rather than clamped." },
      { heading: "Download or print", text: "Download SVG for a reusable file, or Print to send just the grid to the printer." },
    ],
    useCases: [
      { title: "Classroom handouts", text: "Print a −10 to 10 grid with a 1-unit step for plotting practice." },
      { title: "Graphing equations", text: "Generate a clean plane, then plot the line by hand." },
      { title: "Showing data points", text: "List the points and get a labelled scatter on the sheet." },
    ],
    faq: [
      { q: "Can it draw a function like y = 2x + 1?", a: "No. This page draws grid, axes and points only — there is no expression engine behind it. Plot the points you want, or use the slope calculator to find the ones on the line." },
      { q: "Why does it reject my step?", a: "Because the range divided by the step must be a whole number. Otherwise the last grid line stops short of the edge and every reading is offset." },
      { q: "What size paper is it designed for?", a: "The SVG has a viewBox and scales to the page width. The print view strips the site navigation, so the sheet itself goes on the paper." },
      { q: "Are the points labelled?", a: "Yes if you add a label as the third column. Points outside the range are quietly skipped, so widen the range if one is missing." },
      { q: "Is anything uploaded?", a: "No. The SVG is generated in your browser." },
    ],
    relatedTools: ["number-line-generator", "slope-calculator", "unit-circle", "dynamic-geometry", "math-worksheet-generator", "linear-regression-calculator"],
  },

  "dynamic-geometry": {
    title: "Dynamic Geometry",
    desc: "Build a geometry sketch from points and measure angles and lengths.",
    icon: "🔺",
    category: CATEGORIES.utility,
    seoTitle: "Dynamic Geometry — Free Online Sketchpad",
    seoDesc: "Build a geometry sketch from labelled points and segments, then read lengths, angles and the enclosed area. No upload, everything runs in your browser.",
    seoKeywords: [
      "dynamic geometry online free",
      "geometry sketchpad browser",
      "plot points and segments tool",
      "measure angles from coordinates",
      "segment length calculator",
      "polygon area from coordinates",
      "geometry drawing tool free",
      "distance between points sketch",
      "coordinate geometry sketchpad",
      "free geometry plotter online",
      "angle between two segments",
      "shoelace area calculator",
    ],
    description:
      "<p>Type your points — a label and two coordinates per line — connect them with segments and the sketch appears with the measurements worked out beside it: the length of each segment, the angle at every vertex where two segments meet, and the enclosed area when the segments form a closed loop.</p>" +
      "<p>Everything is typed rather than dragged. That is deliberate: a numerical sketch can be reproduced exactly and shared as text, and it is the reason the tool says plainly that dragging and transformations are not supported here. It also means no GeoGebra or Sketchpad import.</p>" +
      "<p>Angles come from the angle between the two vectors at a shared vertex, lengths from the coordinate differences and the area from the shoelace formula. Labels must be unique, segments may not join a point to itself, and a sketch holds at most twelve points. The SVG is generated locally and nothing is uploaded.</p>",
    howToUse: [
      { heading: "List the points", text: "One per line as: label x y, for example A 0 0. Up to twelve points." },
      { heading: "Connect them", text: "One segment per line with two labels: A B. Labels must match the points above." },
      { heading: "Read the measurements", text: "Segment lengths, every vertex angle and — if the loop closes — the enclosed area." },
      { heading: "Download or print", text: "Download the sketch as SVG, or Print to send just the figure to the printer." },
    ],
    useCases: [
      { title: "Checking a construction", text: "Enter the coordinates and confirm the lengths and angles you calculated." },
      { title: "Polygon area", text: "Close the loop and read the area from the shoelace formula." },
      { title: "Angle between two edges", text: "See the exact angle at a vertex without reaching for a protractor." },
    ],
    faq: [
      { q: "Can I drag the points?", a: "No. Points are typed or stepped numerically. Dragging would make the sketch unreproducible and needs a pointer-event layer this tool does not have." },
      { q: "Does it import from GeoGebra?", a: "No. There is no file import of any kind — the sketch is defined by the two text boxes." },
      { q: "How is the area calculated?", a: "By the shoelace formula over the polygon, but only when the segments form a single closed loop through every point. Otherwise the area row is not shown rather than guessed." },
      { q: "How many points can I use?", a: "Twelve. That is enough for a labelled classroom figure and keeps the sketch readable." },
      { q: "Is my sketch uploaded?", a: "No. The SVG and the measurements are produced in your browser." },
    ],
    relatedTools: ["coordinate-plane-generator", "unit-circle", "triangle-calculator", "slope-calculator", "math-worksheet-generator"],
  },

  "math-worksheet-generator": {
    title: "Math Worksheet Generator",
    desc: "Make a printable worksheet with an answer key in one go.",
    icon: "📄",
    category: CATEGORIES.generator,
    seoTitle: "Math Worksheet Generator — Free Printable",
    seoDesc: "Make a printable arithmetic worksheet with your own operator, difficulty, question count and seed, plus an optional answer key. No upload, runs locally.",
    seoKeywords: [
      "math worksheet generator",
      "printable maths worksheets free",
      "addition worksheet generator",
      "multiplication drill maker",
      "arithmetic practice sheet generator",
      "worksheet with answer key",
      "random maths questions printable",
      "times table worksheet maker",
      "free printable maths drill",
      "maths worksheet no signup",
      "generate arithmetic questions",
      "primary maths worksheet pdf",
    ],
    description:
      "<p>Generate an arithmetic worksheet: pick an operator or a mix, a difficulty, how many questions and how many columns, and decide whether the answer key goes on the same page. The sheet is laid out with a name and date line at the top, ready to print.</p>" +
      "<p>Reproducibility is the point of the seed field. The questions come from a seeded generator, so the same seed, operator, difficulty and count always produce the same sheet — which means you can print the key once and regenerate the exact paper later. Duplicate questions within a sheet are filtered out.</p>" +
      "<p>Division questions are built from an exact quotient and divisor so no answer has a remainder, and subtraction never goes negative. It is arithmetic only — no word problems and no diagrams. The sheet is a local SVG and nothing is uploaded.</p>",
    howToUse: [
      { heading: "Pick the operator and difficulty", text: "Addition, subtraction, multiplication, division or a mix of all four." },
      { heading: "Set the count and columns", text: "Up to 60 questions in up to five columns, which fits an A4 page." },
      { heading: "Choose a seed", text: "Any text. The same seed with the same settings gives the same questions every time." },
      { heading: "Print with or without the key", text: "Tick the checkbox to add an answer block at the bottom of the same sheet." },
    ],
    useCases: [
      { title: "Daily drills", text: "Generate a fresh ten-question sheet each morning with a new seed." },
      { title: "Mixed practice", text: "One sheet covering all four operations at a chosen difficulty." },
      { title: "Reusable keys", text: "Keep the seed so the answer key you printed still matches." },
    ],
    faq: [
      { q: "Can two sheets be identical?", a: "Yes — that is the feature. The same seed, operator, difficulty and count always produce the same questions." },
      { q: "Do the answers involve remainders?", a: "No. Division questions are constructed from a divisor and a quotient so every answer is a whole number, and subtraction never dips below zero." },
      { q: "What difficulty levels do the numbers cover?", a: "Easy stays within 10 for addition and 5 for multiplication, medium within 20 and 10, hard uses two-digit addition and multiplication up to 12." },
      { q: "Can it make word problems?", a: "No. The generator produces plain arithmetic expressions only — no diagrams, no word problems." },
      { q: "Is anything uploaded?", a: "No. The worksheet is generated as an SVG in your browser." },
    ],
    relatedTools: ["multiplication-chart", "number-line-generator", "coordinate-plane-generator", "long-division-calculator", "handwriting-worksheet", "truth-table-generator"],
  },

  "multiplication-chart": {
    title: "Multiplication Chart",
    desc: "Print a fillable times-table grid and a blank practice version.",
    icon: "✖️",
    category: CATEGORIES.generator,
    seoTitle: "Multiplication Chart — Free Times Table",
    seoDesc: "Print a fillable times table grid up to 20 x 20, or a blank practice version with the headers kept. Runs in your browser — no upload, no sign-up at all.",
    seoKeywords: [
      "multiplication chart printable",
      "times table grid free",
      "multiplication table up to 12",
      "blank times table worksheet",
      "20x20 multiplication chart",
      "printable times table pdf",
      "multiplication grid maker",
      "free times table chart",
      "fillable multiplication table",
      "times table practice sheet",
      "printable maths chart",
      "multiplication chart no signup",
    ],
    description:
      "<p>A full times-table grid from 1 to whatever you choose between 2 and 20, with the header row and column shaded so it is easy to follow the rows and columns. Tick the blank option and the headers stay while the products disappear, giving you a fill-in practice sheet.</p>" +
      "<p>The size is clamped at 20 rather than squeezed: above that the cell text and the grid lines both become unreadable on A4, and the page says the value was clamped instead of silently drawing something illegible. The multiplication sign sits in the top-left corner cell where the two headers meet.</p>" +
      "<p>The chart is an SVG generated in your browser, so it prints sharply at any size and downloads as one self-contained file. Nothing is uploaded and there is no account.</p>",
    howToUse: [
      { heading: "Choose the largest number", text: "Between 2 and 20. Twelve is the usual classroom table." },
      { heading: "Pick filled or blank", text: "Blank keeps the headers and clears the products for practice." },
      { heading: "Download or print", text: "Download SVG for reuse, or Print to send only the chart to the printer." },
      { heading: "Change the size", text: "Regenerate at another size without losing the blank setting." },
    ],
    useCases: [
      { title: "Wall chart", text: "Print a 12 × 12 chart for a classroom or bedroom wall." },
      { title: "Practice sheets", text: "Print the blank version and have it filled in, then check against the full chart." },
      { title: "Exam reference", text: "Include a clean grid in a maths paper or revision pack." },
    ],
    faq: [
      { q: "Why does it stop at 20?", a: "Because the cell text stops being legible at A4 beyond that. Larger values are clamped, and the page tells you it happened." },
      { q: "Is the blank version still usable?", a: "Yes. The header row and column keep their numbers so the structure is obvious, and only the products are removed." },
      { q: "Can I get a 15×15 chart?", a: "Yes — type 15 in the size box, or any whole number between 2 and 20." },
      { q: "Does it show the diagonal?", a: "Squares down the diagonal are printed in place like every other cell, so you can see the pattern visually." },
      { q: "Is anything uploaded?", a: "No. The chart is generated locally." },
    ],
    relatedTools: ["math-worksheet-generator", "number-line-generator", "prime-factorization-calculator", "long-division-calculator", "calculators"],
  },

  "truth-table-generator": {
    title: "Truth Table Generator",
    desc: "Build a truth table for a Boolean expression and check tautologies.",
    icon: "🔀",
    category: CATEGORIES.generator,
    seoTitle: "Truth Table Generator — Free Boolean Solver",
    seoDesc: "Build a truth table for any Boolean expression, up to 8 variables, and see whether it is a tautology, a contradiction or satisfiable. No upload at all.",
    seoKeywords: [
      "truth table generator",
      "boolean expression calculator",
      "tautology checker online",
      "logic table maker free",
      "propositional logic solver",
      "truth table for p and q",
      "contradiction checker",
      "boolean algebra table generator",
      "symbolic logic truth table",
      "free truth table tool",
      "logic expression evaluator",
      "truth table with 3 variables",
    ],
    description:
      "<p>Type a Boolean expression such as <code>p and (q or not r)</code> and get the full truth table, with the variable list and a classification: tautology, contradiction or merely satisfiable.</p>" +
      "<p>Both notations work. You can write Unicode symbols (¬ ∧ ∨ ⊕ → ↔) or ASCII (not, and, or, xor, implies, iff, !, ~, &amp;&amp;, ||, -&gt;, &lt;-&gt;), and mixing them is fine. Precedence runs not, then and, then or/xor, then implies, then iff, so brackets are optional but always allowed.</p>" +
      "<p>The limits are stated on the page rather than discovered by surprise: eight variables at most (256 rows), single-letter variable names, and no quantifiers, predicates or arithmetic comparisons. Everything is evaluated in your browser and nothing is uploaded.</p>",
    howToUse: [
      { heading: "Type the expression", text: "For example p and (q or not r), or with symbols: p ∧ (q ∨ ¬r)." },
      { heading: "Read the table", text: "Every combination in counter order, with T and F in each column." },
      { heading: "Check the classification", text: "All true means a tautology, all false a contradiction, otherwise satisfiable." },
      { heading: "Copy or download", text: "The table is plain text, so it copies into a document or an email cleanly." },
    ],
    useCases: [
      { title: "Checking a proof", text: "Confirm that p → q is equivalent to ¬p ∨ q." },
      { title: "Digital logic", text: "Verify a gate expression before wiring it up." },
      { title: "Discrete maths homework", text: "Show the full table and whether the statement is a tautology." },
    ],
    faq: [
      { q: "Which operators are supported?", a: "not (¬ ! ~), and (∧ &amp;&amp; &amp;), or (∨ || |), xor (⊕ ^), implies (→ -&gt; =&gt;), iff (↔ &lt;-&gt; &lt;=&gt;). They can be mixed freely." },
      { q: "How many variables can I use?", a: "Eight, which is 256 rows. The cap exists because the table has to stay readable; the parser refuses a ninth variable with a message." },
      { q: "Are variables single letters only?", a: "Yes. A run like pq is read as two separate variables, which matches how Boolean algebra is written." },
      { q: "Can it do arithmetic comparisons?", a: "No. This is propositional logic: quantifiers, predicates and things like x &gt; 2 are outside the grammar and are reported as unexpected tokens." },
      { q: "Is anything uploaded?", a: "No. The table is computed in your browser." },
    ],
    relatedTools: ["math-worksheet-generator", "equation-editor", "multiplication-chart", "long-division-calculator", "markdown"],
  },

  "unit-circle": {
    title: "Unit Circle",
    desc: "Explore the unit circle: pick an angle, read sine and cosine.",
    icon: "🌀",
    category: CATEGORIES.generator,
    seoTitle: "Unit Circle — Free Interactive Trig Tool",
    seoDesc: "Explore the unit circle: drag the angle slider, see sine, cosine and tangent, the quadrant and a printable diagram. Runs in your browser, with no upload.",
    seoKeywords: [
      "unit circle interactive",
      "unit circle with sine and cosine",
      "unit circle degrees and radians",
      "trigonometry circle tool",
      "sine cosine tangent values",
      "unit circle printable chart",
      "angle quadrant calculator",
      "trig values for any angle",
      "unit circle diagram free",
      "sin cos tan of 30 degrees",
      "unit circle practice tool",
      "free trigonometry calculator",
    ],
    description:
      "<p>Slide the angle — or type an exact value from −360° to 720° — and the unit circle redraws with the radius, the projections onto both axes and the point on the circle. Beside it you get the sine, cosine and tangent values, the normalised angle and which quadrant it lands in.</p>" +
      "<p>Angles beyond one full turn are normalised rather than rejected, which is useful for negative angles and for rotations. The tangent is undefined at 90° and every 180° after it; the display shows a dash there instead of an enormous number that looks like a value.</p>" +
      "<p>The diagram is an SVG generated in your browser, so it downloads and prints at any size. Values are double-precision decimals shown to six places — exact forms such as √3/2 are not produced, which the footnote states.</p>",
    howToUse: [
      { heading: "Pick an angle", text: "Drag the slider or type a value. Anything from −360° to 720° works and is normalised for the quadrant report." },
      { heading: "Switch units", text: "The toggle shows the angle in degrees or radians — the trig values are the same either way." },
      { heading: "Read the values", text: "cos, sin and tan to six decimals, with a dash where the tangent is undefined." },
      { heading: "Download or print", text: "Download the SVG as a revision sheet, or Print it for a classroom handout." },
    ],
    useCases: [
      { title: "Revision sheet", text: "Print the circle at 30°, 45° and 60° and compare the values." },
      { title: "Understanding radians", text: "Switch units to see the same angle two ways." },
      { title: "Checking a calculation", text: "Confirm the sign of sine and cosine by quadrant." },
    ],
    faq: [
      { q: "Why does the tangent show a dash?", a: "Because tangent is undefined where cosine is zero — at 90° and every 180° after it. Showing a very large number would suggest it is defined." },
      { q: "Does it give exact values like √3/2?", a: "No. The values are computed numerically and shown to six decimals. If you need exact forms, the equation editor and LaTeX converter are the right tools." },
      { q: "How are angles over 360° handled?", a: "They are normalised for the quadrant report, so 450° reports as quadrant I at 90°. The trig values follow the normalised angle automatically." },
      { q: "Can I see the triangle?", a: "The projections from the point to both axes are drawn as dashed lines, which is the reference triangle without the hypotenuse label." },
      { q: "Is anything uploaded?", a: "No. The diagram and the values are computed in your browser." },
    ],
    relatedTools: ["circle-calculator", "coordinate-plane-generator", "dynamic-geometry", "triangle-calculator", "right-triangle-calculator"],
  },

  // ==================== InBrowser B3 image (2026-12) ====================
  "apng-maker": {
    title: "APNG Maker",
    desc: "Turn a set of images into an animated PNG with frame delays.",
    icon: "📎",
    category: CATEGORIES.image,
    seoTitle: "APNG Maker — Free Online APNG Creator",
    seoDesc: "Turn a set of images into one animated PNG with per-frame delays and a loop count, transparency included. Runs in your browser — no upload, no sign-up.",
    seoKeywords: [
      "apng maker online free",
      "animated png creator",
      "make apng from images",
      "png to animated png",
      "apng generator browser",
      "create animated png with delays",
      "apng loop count tool",
      "animated png no upload",
      "free apng creator no signup",
      "combine pngs into animation",
      "apng frame delay editor",
      "browser animated png tool",
    ],
    description:
      "<p>Drop a set of images and they become one animated PNG, in the order shown, with a delay you choose for each frame and a loop count (0 loops forever). Transparency survives the round trip because the frames are encoded as 8-bit RGBA.</p>" +
      "<p>Every frame is scaled to one canvas size — match the first frame, the largest, or the smallest — because an APNG frame is a patch on a single canvas and mismatched sizes cannot be composited. The preview under the download button is the real output file, so if it animates there it will animate anywhere.</p>" +
      "<p>Encoding happens entirely in your browser with the native compression stream: nothing is uploaded. The limits are real and stated: 60 frames at most, 30 MB per source image, and 8-bit non-interlaced PNG output.</p>",
    howToUse: [
      { heading: "Drop your frames", text: "Up to 60 images in any common format. They become frames in the order listed." },
      { heading: "Set the frame delay", text: "20 to 1000 ms per frame. 100 ms is a good starting point for a 10 fps feel." },
      { heading: "Pick a loop count", text: "0 loops forever; 1 plays once; anything higher repeats that many times." },
      { heading: "Download the APNG", text: "The preview is the actual file. Use Download and open it anywhere." },
    ],
    useCases: [
      { title: "Sticker sets", text: "Build an animated sticker for messaging apps that accept APNG." },
      { title: "High quality loops", text: "Get full-colour animation where a GIF would band the gradients." },
      { title: "UI micro-animations", text: "Turn a rendered frame sequence into one file for a README or a slide." },
    ],
    faq: [
      { q: "Why did my frames change size?", a: "All frames are drawn onto one canvas, so they are scaled to a common size. Pick match-first, largest or smallest in the canvas-size dropdown." },
      { q: "What is the frame limit?", a: "60 frames. Each frame is compressed separately, so a longer animation would take a long time and a lot of memory in one tab." },
      { q: "Is transparency preserved?", a: "Yes. Frames are encoded as 8-bit RGBA, so alpha survives — unlike a GIF conversion, which is limited to 1-bit transparency." },
      { q: "Is anything uploaded?", a: "No. Decoding and APNG encoding both run in your browser using the native compression stream. There is no network request." },
      { q: "Which PNG files can it read?", a: "8-bit, non-interlaced PNG (colour types 0, 2, 3, 4 and 6) plus JPEG, GIF and WebP as frame sources. 16-bit and interlaced PNGs are refused with a message rather than decoded wrong." },
    ],
    relatedTools: ["apng-to-gif-converter", "gif-to-apng-converter", "apng-compressor", "apng-to-animated-webp-converter", "animated-webp-maker", "create-gif"],
  },

  "apng-to-gif-converter": {
    title: "APNG to GIF Converter",
    desc: "Convert an animated PNG into a looping GIF with the timing kept.",
    icon: "🔁",
    category: CATEGORIES.image,
    seoTitle: "APNG to GIF — Free Online Converter",
    seoDesc: "Convert an animated PNG into a looping GIF, with the frame timing carried over to one uniform delay. Runs in your browser — no upload, no sign-up needed.",
    seoKeywords: [
      "apng to gif converter",
      "convert animated png to gif",
      "apng to gif online free",
      "animated png to gif browser",
      "apng gif conversion no upload",
      "gif from apng free",
      "apng to gif with loop",
      "convert apng to gif no signup",
      "animated png gif maker",
      "apng to gif converter free",
      "png animation to gif",
      "gif export from apng",
    ],
    description:
      "<p>Decode an animated PNG in the browser and get a looping GIF back. The frames are read with a hand-written PNG/APNG decoder, then handed to the GIF89a encoder that already powers the GIF maker on this site — no server and no library.</p>" +
      "<p>Be clear about what GIF costs you: the format has a 256-colour palette and 1-bit transparency, so gradients band and half-transparent pixels become fully on or off. The GIF encoder also takes one delay for the whole animation, so an APNG with uneven frame timings is averaged into a single value and the page tells you what that value was.</p>" +
      "<p>Everything runs locally: your frames never leave the tab, and the preview you see is the real output file.</p>",
    howToUse: [
      { heading: "Drop the animated PNG", text: "One .apng or .png file. A still PNG is reported as having nothing to animate." },
      { heading: "Wait for the decode", text: "Each frame is inflated and composited with the APNG dispose and blend rules." },
      { heading: "Check the preview", text: "The GIF under the download button is the actual file, loop count included." },
      { heading: "Download", text: "Save animation.gif and open it in any player or chat app." },
    ],
    useCases: [
      { title: "Sharing in chat", text: "GIF is still the format every chat app and forum accepts inline." },
      { title: "Email and docs", text: "Put a looping GIF into a document where APNG support is unreliable." },
      { title: "Smaller than expected", text: "A 256-colour GIF is often far smaller than the full-colour APNG it came from." },
    ],
    faq: [
      { q: "Why did the colours change?", a: "GIF has a 256-entry palette shared by every frame. Gradients will band, and semi-transparent pixels become either fully opaque or fully transparent — that is the format, not the converter." },
      { q: "What happened to my per-frame delays?", a: "The GIF encoder takes one delay for the whole animation, so the APNG's frame delays are averaged into a single value, which the result line prints. Uneven timing cannot be represented exactly here." },
      { q: "Is my file uploaded?", a: "No. The APNG is decoded and the GIF is encoded in your browser. Nothing is sent anywhere." },
      { q: "Why was my still PNG rejected?", a: "An APNG without animation chunks produces one frame, and a one-frame GIF is just a static image. The tool says so rather than writing a pointless file." },
      { q: "Is the loop count preserved?", a: "Yes. The APNG loop count is passed to the GIF encoder, where 0 means loop forever." },
    ],
    relatedTools: ["apng-maker", "gif-to-apng-converter", "apng-compressor", "apng-to-animated-webp-converter", "create-gif"],
  },

  "gif-to-apng-converter": {
    title: "GIF to APNG Converter",
    desc: "Convert a GIF into an animated PNG that keeps transparency.",
    icon: "♻️",
    category: CATEGORIES.image,
    seoTitle: "GIF to APNG — Free Online Converter",
    seoDesc: "Convert a GIF into an animated PNG, keeping per-frame delays and transparency. Runs in your browser — no upload, no sign-up, no server involved at all.",
    seoKeywords: [
      "gif to apng converter",
      "convert gif to animated png",
      "gif to apng online free",
      "animated png from gif",
      "gif apng converter browser",
      "gif to apng no upload",
      "apng from gif free",
      "convert gif to apng with delays",
      "gif to png animation",
      "apng converter free online",
      "gif to apng no signup",
      "animated gif to png",
    ],
    description:
      "<p>Turn a GIF into an animated PNG. A GIF carries a full frame timing per image block, so each frame's delay survives the conversion, and the loop count is carried over too. The decoding is done by a hand-written LZW decoder that also handles interlaced GIFs, local palettes and all four disposal methods.</p>" +
      "<p>One honest caveat: a GIF only contains 256 colours (or fewer, per frame). Re-encoding it as APNG does not add colours that were never there — the output is a full-colour container holding the same palette-dominated image. What you get is a format with real alpha instead of 1-bit transparency.</p>" +
      "<p>Files above 300 frames or 40 MB are refused with an explanation rather than being slowly chewed through. Everything happens in your browser and nothing is uploaded.</p>",
    howToUse: [
      { heading: "Drop the GIF", text: "One .gif file. Interlaced GIFs and local palettes are handled." },
      { heading: "Let it decode", text: "Each frame is decoded through LZW and composited using its disposal method." },
      { heading: "Check the preview", text: "The APNG under the download button is the real file, so the timing you see is the timing you get." },
      { heading: "Download the APNG", text: "Save animation.apng and use it wherever APNG is supported." },
    ],
    useCases: [
      { title: "Smoother transparency", text: "Move from 1-bit GIF transparency to a real alpha channel." },
      { title: "Better quality retention", text: "Keep the animation lossless while editing it further in tools that prefer APNG." },
      { title: "Archive", text: "Convert a folder of GIFs into a format that supports full colour for a redesign." },
    ],
    faq: [
      { q: "Will the APNG have more colours than the GIF?", a: "No. The information is not in the source. The APNG is full-colour capable, but every pixel still comes from the GIF's palette — you cannot recover colours that were never stored." },
      { q: "Are the frame delays kept?", a: "Yes, each frame keeps its own delay from the GIF's graphic control extension, and the loop count is carried over." },
      { q: "How big can the GIF be?", a: "Up to 40 MB and 300 frames. Beyond that the tool refuses rather than running out of memory mid-decode." },
      { q: "Does it handle interlaced GIFs?", a: "Yes. Interlacing is undone with the standard four-pass order before the frames are composited." },
      { q: "Is anything uploaded?", a: "No. Decoding and encoding both happen in your browser tab." },
    ],
    relatedTools: ["apng-maker", "apng-to-gif-converter", "gif-to-animated-webp-converter", "apng-compressor", "create-gif"],
  },

  "apng-compressor": {
    title: "APNG Compressor",
    desc: "Shrink an APNG by recompressing frames and dropping duplicates.",
    icon: "🪶",
    category: CATEGORIES.image,
    seoTitle: "APNG Compressor — Free Online APNG Tool",
    seoDesc: "Shrink an animated PNG losslessly: merge identical frames and re-encode only the changed region. Before and after sizes shown. No upload, in your browser.",
    seoKeywords: [
      "apng compressor online",
      "compress animated png free",
      "reduce apng file size",
      "apng optimizer browser",
      "apng lossless compression",
      "make apng smaller",
      "animated png size reduction",
      "apng duplicate frame removal",
      "apng optimise free",
      "compress apng no upload",
      "apng file size tool",
      "apng recompress online",
    ],
    description:
      "<p>Make an animated PNG smaller without touching a single pixel. Two lossless passes do the work: consecutive identical frames are merged into one with their delays added, and every later frame is stored as just the rectangle that changed instead of the whole canvas.</p>" +
      "<p>The result line shows before, after and the percentage, plus how many frames were merged — so a file that did not shrink is explained rather than hidden. If nothing repeats there is no redundancy to remove, the output can be the same size or a little larger, and the page says so and tells you to keep the original.</p>" +
      "<p>Everything happens in your browser: the APNG is decoded, re-encoded and compared locally. Nothing is uploaded, and because the process is lossless the pixels are exactly what they were.</p>",
    howToUse: [
      { heading: "Drop the APNG", text: "One animated PNG. A still PNG is reported as having nothing to compress." },
      { heading: "Wait for the re-encode", text: "Frames are decoded, duplicates merged and each frame stored as its changed rectangle." },
      { heading: "Compare the sizes", text: "Before, after and the percentage are shown with the frame count change." },
      { heading: "Download if it helped", text: "If the file got bigger, the page tells you to keep the original — that is a real outcome." },
    ],
    useCases: [
      { title: "Screen recordings", text: "A recorded UI animation usually repeats most of the screen between frames, which the diff pass exploits." },
      { title: "Sticker delivery", text: "Get an animated sticker under a platform's size limit without any quality loss." },
      { title: "Checking a claim", text: "See how many frames in a file are actually duplicates." },
    ],
    faq: [
      { q: "Is this lossy?", a: "No. No pixel is modified. The only changes are removing duplicate frames and storing each frame as its changed region — both reversible lossless." },
      { q: "Why did my file get bigger?", a: "If nothing repeats there is no redundancy to remove, and re-encoding can land a few bytes larger than the original encoder did. The tool says so and suggests keeping the original." },
      { q: "How much can it save?", a: "It depends entirely on duplicate frames and how much of each frame changes. Animations with a lot of static area can drop a lot; already-optimised files may save nothing." },
      { q: "Does it work on 16-bit or interlaced APNGs?", a: "No. The decoder accepts 8-bit non-interlaced files only, and says so with a clear message for anything else." },
      { q: "Is my file uploaded?", a: "No. Decode, re-encode and the size comparison all happen in your browser." },
    ],
    relatedTools: ["apng-maker", "apng-to-gif-converter", "line-animated-sticker-checker", "gif-to-apng-converter", "image-compress"],
  },

  "line-animated-sticker-checker": {
    title: "LINE Animated Sticker Checker",
    desc: "Check an APNG against LINE animated sticker limits before upload.",
    icon: "💬",
    category: CATEGORIES.image,
    seoTitle: "LINE Sticker Checker — Free APNG Check",
    seoDesc: "Check an APNG against LINE's animated sticker limits — size, frames, loops, duration, file size — with a pass/fail list. No upload, runs in your browser.",
    seoKeywords: [
      "line sticker checker",
      "line animated sticker requirements",
      "apng sticker validator",
      "line creators market sticker size",
      "line sticker 270x270 check",
      "animated sticker spec checker",
      "line sticker frame limit",
      "line sticker file size limit",
      "sticker apng validation free",
      "line sticker upload checklist",
      "apng sticker requirements tool",
      "line sticker rules 2026",
    ],
    description:
      "<p>Before you upload an animated sticker to LINE, check it against the limits. Drop the file, pick whether you are submitting an animated sticker, a main image or a chat tab, and read a pass/fail list: canvas size, one side exactly 270, frame count, loop count, total duration, file size, 8-bit non-interlaced, transparency and colour type.</p>" +
      "<p>The tool produces no file — it is a checklist. It reads only the chunk headers, so the report is instant even on a 1 MB animation, and it tells you exactly which rule failed and by how much (320 × 271 fails the exact-side rule even though it is under the width limit).</p>" +
      "<p>The rules are transcribed from the LINE Creators Market guidelines as of 2026-12-20 and the date is printed on the report. LINE can change them; if a check disagrees with the current guidelines, trust the guidelines. Nothing is uploaded.</p>",
    howToUse: [
      { heading: "Drop the APNG", text: "One file. A still PNG is fine for the chat-tab mode and fails the animated ones." },
      { heading: "Pick what you are submitting", text: "Animated sticker, main image (240 × 240) or chat tab (96 × 74)." },
      { heading: "Read the pass/fail list", text: "Every rule shows what was measured and what was expected, so a failure is actionable." },
      { heading: "Fix and re-check", text: "Change the file in your editor, drop it again and confirm the list is green." },
    ],
    useCases: [
      { title: "Before submitting", text: "Catch a 271px side or 25 frames before LINE's own review does." },
      { title: "Checking the main image", text: "Confirm the 240 × 240 companion image matches the spec." },
      { title: "Chat tab", text: "Verify the 96 × 74 still PNG is not accidentally animated." },
    ],
    faq: [
      { q: "Which rules are checked?", a: "Animated sticker: one side exactly 270 and the other at most 320, 5–20 frames, 1–4 loops, at most 4 s total, at most 1 MB, APNG, transparency, 8-bit non-interlaced, not palette-indexed. Main image: 240 × 240 APNG. Chat tab: 96 × 74 PNG." },
      { q: "How current are these limits?", a: "They are a local snapshot transcribed from the LINE Creators Market guidelines on 2026-12-20, and the report prints that date. This is not a LINE-certified or LINE-endorsed checker — LINE can change the spec, so treat the report as a checklist and confirm against the live guidelines before you submit." },
      { q: "Does it check the artwork itself?", a: "No. Content review and artistic judgement are LINE's job. This is a structural spec check only." },
      { q: "Does it detect identical frames?", a: "No — that would need a pixel decode, and this checker reads chunk headers only so it stays instant. Everything it reports comes from the file structure." },
      { q: "Is my sticker uploaded?", a: "No. The file is read in your browser and no report leaves the page." },
    ],
    relatedTools: ["apng-maker", "apng-compressor", "apng-to-gif-converter", "gif-to-apng-converter", "apng-to-animated-webp-converter"],
  },

  "animated-webp-maker": {
    title: "Animated WebP Maker",
    desc: "Build an animated WebP from image frames with a loop and delays.",
    icon: "🎠",
    category: CATEGORIES.image,
    seoTitle: "Animated WebP Maker — Free Online Tool",
    seoDesc: "Build an animated WebP from up to 120 image frames with a chosen frame rate and loop count. Runs in your browser — the first run fetches the engine, no upload.",
    seoKeywords: [
      "animated webp maker",
      "create animated webp from images",
      "webp animation generator",
      "images to animated webp free",
      "make animated webp online",
      "webp frames to animation",
      "animated webp creator browser",
      "convert frames to webp animation",
      "animated webp loop tool",
      "free animated webp maker",
      "webp animation no upload",
      "build animated webp online",
    ],
    description:
      "<p>Turn a sequence of images into one animated WebP. Pick the frames, set the frame rate and the encoder writes a looping animation that is usually far smaller than the equivalent GIF, with real transparency rather than GIF's 1-bit alpha.</p>" +
      "<p>Straight talk about the engine: the encoder is ffmpeg compiled to WebAssembly, about 7 MB, fetched the first time anyone converts on this page. It runs entirely in your browser — nothing is uploaded — but it is meaningfully slower than a native canvas path, so a 100-frame job takes a visible moment. Progress is shown, and if the engine cannot load you get a message pointing at the APNG Maker and the GIF encoder, which need no engine at all.</p>" +
      "<p>Limits: 120 frames, 30 MB per image, no audio track. The output is always the encoder's best effort at the frame rate you chose.</p>",
    howToUse: [
      { heading: "Drop your frames", text: "Up to 120 images. They are encoded in the order listed." },
      { heading: "Set the frame rate", text: "1 to 30 fps. The duration is shown next to the slider." },
      { heading: "Convert", text: "The first run downloads about 7 MB of WebAssembly; later runs reuse it." },
      { heading: "Download", text: "Save the .webp and check the playback in a browser — every modern browser animates WebP." },
    ],
    useCases: [
      { title: "Web animations", text: "Half the size of the same animation as a GIF, with smooth alpha." },
      { title: "Product loops", text: "Turn rendered frames into a looping hero image for a landing page." },
      { title: "From a screen capture", text: "Export a burst of frames and stitch them into one file." },
    ],
    faq: [
      { q: "Why does the first conversion take so long?", a: "The ffmpeg WebAssembly engine is about 7 MB and is downloaded once, then cached by the browser. After that the conversion is local, though still slower than native code." },
      { q: "Is my file uploaded?", a: "No. The engine runs inside your browser tab and the frames never leave it. The only network request is fetching the engine itself." },
      { q: "What if the engine does not load?", a: "You get a clear message instead of a spinner. The APNG Maker and the GIF encoder on this site do the same job without any engine." },
      { q: "Is there audio?", a: "No. This is an image animation; the output has no audio track." },
      { q: "What are the limits?", a: "120 frames and 30 MB per source image. Both are refused with a message before any encoding starts." },
    ],
    relatedTools: ["apng-maker", "apng-to-animated-webp-converter", "animated-webp-to-gif-converter", "animated-webp-to-apng-converter", "gif-to-animated-webp-converter", "create-gif"],
  },

  "apng-to-animated-webp-converter": {
    title: "APNG to Animated WebP",
    desc: "Convert an animated PNG to animated WebP with transparency.",
    icon: "🪄",
    category: CATEGORIES.image,
    seoTitle: "APNG to WebP — Free Animated Converter",
    seoDesc: "Convert an animated PNG to animated WebP, keeping transparency and loop count. Converted in your browser — the first run fetches the engine, no upload.",
    seoKeywords: [
      "apng to webp converter",
      "convert apng to animated webp",
      "animated png to webp free",
      "apng webp online converter",
      "animated webp from apng",
      "apng to webp with transparency",
      "apng webp browser tool",
      "convert apng to webp no upload",
      "animated webp converter free",
      "apng to webp loop preserved",
      "webp animation from png",
      "apng to webp no signup",
    ],
    description:
      "<p>Re-encode an animated PNG as animated WebP, keeping transparency and the loop count. WebP animation is typically a good deal smaller than APNG at the same visual quality, which is the main reason to convert.</p>" +
      "<p>The conversion uses the ffmpeg WebAssembly build already in this site (about 7 MB, fetched on first use, cached afterwards). It runs locally: the frames are never uploaded. Timing is rebuilt on ffmpeg's own time base, so durations are preserved to the order of 10 ms rather than bit-exactly frame for frame — that is stated rather than glossed over.</p>" +
      "<p>Limits: 30 MB per input and no audio track. If the engine cannot be loaded you get an explicit message with an engine-free alternative instead of a stalled progress bar.</p>",
    howToUse: [
      { heading: "Drop the APNG", text: "One animated PNG file." },
      { heading: "Convert", text: "The first run downloads about 7 MB of WebAssembly, then the conversion runs locally." },
      { heading: "Watch the progress", text: "A percentage bar shows the engine working; a 100-frame file takes a little while." },
      { heading: "Download", text: "Save the .webp. Every current browser animates WebP natively." },
    ],
    useCases: [
      { title: "Site performance", text: "Swap a heavy APNG for an animated WebP and cut the transfer size." },
      { title: "Sticker repurposing", text: "Reuse an APNG sticker as a web animation with alpha." },
      { title: "Archive migration", text: "Move a folder of APNGs into a smaller container format." },
    ],
    faq: [
      { q: "Is transparency preserved?", a: "Yes. The encoder writes WebP with an alpha channel, so the transparent areas of the APNG stay transparent — unlike a GIF conversion." },
      { q: "Are the frame timings exact?", a: "Not bit-exactly. ffmpeg rebuilds the animation on its own time base, so total duration is preserved to roughly 10 ms. If you need frame-exact timing, keep the APNG." },
      { q: "Why is there a 7 MB download?", a: "The encoder is ffmpeg compiled to WebAssembly, fetched the first time anyone converts on this page and cached afterwards. It runs in your browser; nothing is uploaded." },
      { q: "What if the encoder fails?", a: "You get a readable message and a pointer to the APNG to GIF converter, which needs no engine." },
      { q: "What are the limits?", a: "30 MB per file. Anything larger is rejected before the conversion starts." },
    ],
    relatedTools: ["apng-maker", "animated-webp-to-apng-converter", "gif-to-animated-webp-converter", "apng-to-gif-converter", "animated-webp-maker"],
  },

  "animated-webp-to-apng-converter": {
    title: "Animated WebP to APNG",
    desc: "Convert an animated WebP into an APNG and keep the timing.",
    icon: "🎭",
    category: CATEGORIES.image,
    seoTitle: "WebP to APNG — Free Animated Converter",
    seoDesc: "Convert an animated WebP into an APNG and keep the timing. Runs locally in your browser — the first conversion fetches the engine, no file is uploaded.",
    seoKeywords: [
      "animated webp to apng",
      "webp to apng converter",
      "convert animated webp to png",
      "animated webp apng free",
      "webp animation to apng",
      "animated webp converter browser",
      "webp to apng online free",
      "webp to apng no upload",
      "convert webp animation to png",
      "webp apng converter free",
      "webp to apng timing kept",
      "animated image format converter",
    ],
    description:
      "<p>Turn an animated WebP into an animated PNG. The frames are decoded and re-encoded by the ffmpeg WebAssembly build already in this site, so the loop count and the frame timing carry across.</p>" +
      "<p>Set expectations on size: APNG is usually noticeably larger than the animated WebP it came from, because WebP compresses each frame more aggressively. You convert for compatibility — editors, sticker pipelines and some messaging apps accept APNG but not animated WebP — not to save bytes.</p>" +
      "<p>The engine is about 7 MB and is fetched the first time you convert on this page. Everything runs locally, nothing is uploaded, and loop count is passed to the APNG muxer, though the output's own loop value is what counts once written.</p>",
    howToUse: [
      { heading: "Drop the animated WebP", text: "One .webp file containing more than one frame." },
      { heading: "Convert", text: "The first run downloads about 7 MB of WebAssembly; afterwards the engine is cached." },
      { heading: "Watch the progress bar", text: "Each frame is decoded and re-encoded locally." },
      { heading: "Download the APNG", text: "Save the .apng and open it in a browser — Chrome, Firefox and Safari all animate APNG." },
    ],
    useCases: [
      { title: "Sticker pipeline", text: "Reach a tool or platform that takes APNG but not animated WebP." },
      { title: "Editing", text: "Work on the frames in an editor that understands APNG." },
      { title: "Compatibility", text: "APNG has broader editor support than animated WebP." },
    ],
    faq: [
      { q: "Will the APNG be bigger?", a: "Almost always, often three to five times. WebP compresses frames harder. Convert for compatibility, not for size." },
      { q: "Is the loop count preserved?", a: "It is passed to the APNG muxer, and the value written into the file is what players use. Check the animation plays as expected." },
      { q: "Is the timing exact?", a: "Frame timing comes across at ffmpeg's time resolution — good to tens of milliseconds, not necessarily bit-identical per frame." },
      { q: "Why the 7 MB download?", a: "That is the ffmpeg WebAssembly core, fetched once and cached. It runs in your tab; your file is never uploaded." },
      { q: "What if the engine fails to load?", a: "You get an explicit message and a suggestion to rebuild the animation with the APNG Maker, which needs no engine." },
    ],
    relatedTools: ["apng-maker", "apng-to-animated-webp-converter", "animated-webp-to-gif-converter", "gif-to-apng-converter", "animated-webp-maker"],
  },

  "animated-webp-to-gif-converter": {
    title: "Animated WebP to GIF",
    desc: "Convert an animated WebP into a looping GIF you can share.",
    icon: "🎬",
    category: CATEGORIES.image,
    seoTitle: "WebP to GIF — Free Animated Converter",
    seoDesc: "Convert an animated WebP into a looping GIF with a two-pass palette filter that keeps banding low. Runs in your browser — first run loads the engine, no upload.",
    seoKeywords: [
      "animated webp to gif",
      "webp to gif converter",
      "convert animated webp to gif",
      "webp animation to gif free",
      "animated webp gif online",
      "webp to gif browser converter",
      "webp to gif no upload",
      "webp animation converter free",
      "gif from animated webp",
      "webp to gif palette",
      "animated webp gif no signup",
      "convert webp animation online",
    ],
    description:
      "<p>Convert an animated WebP into a looping GIF. Because GIF only holds 256 colours, the conversion goes through ffmpeg's two-pass palette filter — one pass to build the best palette for the whole animation, one to apply it — which keeps banding noticeably lower than a naive quantisation.</p>" +
      "<p>The engine is the ffmpeg WebAssembly build already in this site: about 7 MB, fetched on first use and cached afterwards. It runs in your browser, so the frames never leave the device. Frame rate and duration follow the input.</p>" +
      "<p>Expect the GIF to be larger than the WebP it came from. That is normal — WebP was designed to beat GIF on size, and you are converting for compatibility with players and chat apps that still only take GIF.</p>",
    howToUse: [
      { heading: "Drop the animated WebP", text: "One .webp file with more than one frame." },
      { heading: "Convert", text: "The first run downloads about 7 MB of WebAssembly and caches it." },
      { heading: "Wait through the palette passes", text: "The two-pass filter doubles the work, which is the price of clean colours." },
      { heading: "Download the GIF", text: "Save the .gif and share it anywhere a GIF is accepted." },
    ],
    useCases: [
      { title: "Chat and forums", text: "GIF is still the only inline animation format everywhere." },
      { title: "Legacy players", text: "Export to GIF for tools that never adopted WebP animation." },
      { title: "Quality retention", text: "The two-pass palette keeps gradients looking closer to the source than a single pass would." },
    ],
    faq: [
      { q: "Why is the GIF bigger than the WebP?", a: "Because GIF is a 256-colour format with weak compression. Animated WebP exists specifically to be smaller. You convert for compatibility, not for size." },
      { q: "How are the colours chosen?", a: "A palettegen pass builds one palette from the whole animation, then a paletteuse pass maps every frame onto it. That is why gradients band less than with a naive conversion." },
      { q: "Is my file uploaded?", a: "No. The engine runs inside the browser tab; the only network request is downloading the engine itself the first time." },
      { q: "What happens to transparency?", a: "GIF supports only fully transparent or fully opaque pixels, so soft alpha edges become hard. That is the format's limit." },
      { q: "What if the engine will not load?", a: "You get an error explaining it and a pointer to the engines-free converters on this site." },
    ],
    relatedTools: ["apng-to-gif-converter", "gif-to-apng-converter", "animated-webp-maker", "animated-webp-to-apng-converter", "create-gif"],
  },

  "gif-to-animated-webp-converter": {
    title: "GIF to Animated WebP",
    desc: "Convert a GIF to animated WebP for a much smaller file.",
    icon: "🌈",
    category: CATEGORIES.image,
    seoTitle: "GIF to WebP — Free Animated Converter",
    seoDesc: "Convert a GIF to animated WebP, which is usually much smaller at the same quality. Runs locally in your browser — first run fetches the engine, no upload.",
    seoKeywords: [
      "gif to animated webp",
      "gif to webp converter",
      "convert gif to animated webp",
      "gif webp animation free",
      "gif to webp online",
      "animated webp from gif",
      "shrink gif to webp",
      "gif to webp no upload",
      "gif webp converter browser",
      "smaller animated webp",
      "gif to webp free converter",
      "convert gif animation online",
    ],
    description:
      "<p>Convert a GIF to animated WebP, which is usually a much smaller file at the same visual quality, with real transparency instead of GIF's on/off alpha. This is the most common direction to convert, because GIF is the format you have and WebP is the format you want.</p>" +
      "<p>The engine is the ffmpeg WebAssembly build already in this site — about 7 MB, fetched the first time you convert here and cached afterwards. It runs in your browser, so nothing is uploaded. Expect the engine load to dominate the first conversion; the encode itself is quick for a short clip.</p>" +
      "<p>Be honest about the claim: animated WebP is usually smaller, not always. A tiny two-colour GIF can already be near optimal, and depth is decided by libwebp rather than by you. Compare the size the tool reports before deleting the original.</p>",
    howToUse: [
      { heading: "Drop the GIF", text: "One .gif file with one or more frames." },
      { heading: "Convert", text: "The first run downloads about 7 MB of WebAssembly, then caches it." },
      { heading: "Compare the sizes", text: "The result line shows the output size — check it really is smaller before you delete the GIF." },
      { heading: "Download the WebP", text: "Every current browser animates WebP natively, including Safari." },
    ],
    useCases: [
      { title: "Site weight", text: "Replace heavy GIFs on a page with animated WebP and cut the download." },
      { title: "Smoother transparency", text: "Get real alpha instead of GIF's hard-edged 1-bit transparency." },
      { title: "Modernising assets", text: "Migrate an old asset folder to a format current browsers all support." },
    ],
    faq: [
      { q: "Is the WebP always smaller?", a: "Usually, but not guaranteed. It depends on the content: a tiny two-colour GIF may already be near-optimal, and the encoding depth is chosen by libwebp. The tool reports the output size so you can check." },
      { q: "Does transparency survive?", a: "Yes, and it improves: GIF only has 1-bit transparency, while the WebP output keeps a real alpha channel — soft edges stay soft." },
      { q: "Why does the first conversion download 7 MB?", a: "That is the ffmpeg WebAssembly core. It is fetched once and cached by the browser; nothing is uploaded." },
      { q: "Is the timing preserved?", a: "Frame timing comes across on ffmpeg's time base, so the duration is preserved to tens of milliseconds." },
      { q: "What if the engine cannot load?", a: "You get a readable error with an alternative: the GIF to APNG converter on this site needs no engine at all." },
    ],
    relatedTools: ["animated-webp-maker", "gif-to-apng-converter", "apng-to-animated-webp-converter", "animated-webp-to-gif-converter", "create-gif"],
  },

  "svg-optimizer": {
    title: "SVG Optimizer",
    desc: "Trim, round and clean an SVG file and see the size saved.",
    icon: "🧽",
    category: CATEGORIES.dev,
    seoTitle: "SVG Optimizer — Free Online SVG Cleaner",
    seoDesc: "Clean up an SVG: strip comments, metadata and the XML declaration, round geometry and see the bytes saved. Runs in your browser — no upload needed at all.",
    seoKeywords: [
      "svg optimizer online free",
      "svg cleaner browser",
      "reduce svg file size",
      "minify svg free",
      "svg trim whitespace tool",
      "optimise svg icons",
      "remove svg metadata",
      "round svg coordinates",
      "svg file size reducer",
      "free svg optimiser no signup",
      "clean svg markup online",
      "svg compression tool",
    ],
    description:
      "<p>Paste an SVG file and pick which clean-ups to apply: drop comments, strip the XML declaration and DOCTYPE, remove <code>&lt;metadata&gt;</code> blocks, delete attributes with an empty value, collapse insignificant whitespace, and round purely numeric geometry attributes.</p>" +
      "<p>Be clear about what this is: a self-written subset, not SVGO. It does not rewrite path data (no <code>M10 10</code> to relative coordinates), it does not touch the contents of <code>&lt;style&gt;</code>, and it keeps <code>&lt;title&gt;</code> and <code>&lt;desc&gt;</code> because they are what screen readers announce. Every change it does make is listed so the saving is auditable.</p>" +
      "<p>The before and after byte counts are shown with the optimised source, which is all done in your browser — nothing is uploaded and no account is needed.</p>",
    howToUse: [
      { heading: "Paste the SVG", text: "The whole file, including the <svg> element. Malformed markup is reported, not guessed at." },
      { heading: "Tick the clean-ups", text: "Comments, declaration, metadata, empty attributes, whitespace, xmlns and numeric rounding." },
      { heading: "Press Optimise", text: "The optimised source appears with the change list and the byte delta." },
      { heading: "Copy or download", text: "Take the result as text or as a .svg file." },
    ],
    useCases: [
      { title: "Icon sets", text: "Strip the editor metadata that Illustrator and Figma leave behind." },
      { title: "Inlining SVGs", text: "Remove the redundant xmlns before pasting an icon into HTML." },
      { title: "Checking a claim", text: "See why a tool claiming 60% savings could not help your file." },
    ],
    faq: [
      { q: "Is this SVGO?", a: "No. It is a small self-written subset. It will not restructure paths or merge shapes, which is where SVGO's biggest wins come from." },
      { q: "Why did my file barely shrink?", a: "Because nothing redundant was in it. No comments, no metadata, no spare whitespace and no long decimals means there is nothing for these passes to remove." },
      { q: "Does rounding coordinates change how it looks?", a: "Slightly, yes. Rounding a path's control points to two decimals is usually invisible, but a large drawing with tight tolerances can shift. Check the preview and lower the rounding if it looks off." },
      { q: "Are <title> and <style> kept?", a: "Both, deliberately. <title> is what assistive tech reads, and rewriting <style> contents would risk breaking the styles it holds." },
      { q: "Is my file uploaded?", a: "No. Tokenising and rewriting happen in your browser." },
    ],
    relatedTools: ["svg-sprite-generator", "svg-to-image-converter", "svg-to-react-converter", "svg-editor", "png-to-svg"],
  },

  "svg-sprite-generator": {
    title: "SVG Sprite Generator",
    desc: "Combine SVG icons into one sprite with symbol references.",
    icon: "🧩",
    category: CATEGORIES.dev,
    seoTitle: "SVG Sprite Generator — Free Online Tool",
    seoDesc: "Combine up to 50 SVG icons into one sprite of symbol elements, with a ready-to-paste use snippet for each. Runs in your browser — no upload, no sign-up.",
    seoKeywords: [
      "svg sprite generator",
      "svg symbol sprite maker",
      "combine svg icons into sprite",
      "svg sprite free online",
      "icon sprite generator browser",
      "svg use element snippets",
      "svg icon set combiner",
      "sprite sheet from svg",
      "free svg sprite tool",
      "svg symbol generator",
      "svg sprite no signup",
      "combine icons one file",
    ],
    description:
      "<p>Drop a set of SVG icons and get one sprite file back: a hidden root <code>&lt;svg&gt;</code> containing a <code>&lt;symbol&gt;</code> per icon, each with its own id and viewBox, plus a ready-to-paste <code>&lt;use&gt;</code> snippet for every one.</p>" +
      "<p>Each file needs a viewBox — if it only has a numeric width and height, one is derived from those, and if neither exists the file is skipped with a warning rather than silently producing a broken symbol. Duplicate ids are renamed automatically, and anything that references an external image or URL is flagged because a sprite is inline markup and cannot fetch those assets.</p>" +
      "<p>Everything runs in your browser: the files are read as text and assembled locally, so nothing is uploaded and there is no account.</p>",
    howToUse: [
      { heading: "Drop your icons", text: "Up to 50 .svg files. Each needs a viewBox or a width and height." },
      { heading: "Review the symbol list", text: "Every icon gets an id, its viewBox and a <use> snippet to copy." },
      { heading: "Fix any warnings", text: "External references and duplicate ids are reported before you ship the sprite." },
      { heading: "Download sprite.svg", text: "Include it once in the page and reference icons by id. currentColor passes through." },
    ],
    useCases: [
      { title: "Icon systems", text: "Ship one cached file instead of thirty HTTP requests." },
      { title: "Colour inheritance", text: "Symbols inherit currentColor, so icons follow the surrounding text colour." },
      { title: "Design handoff", text: "Hand developers one sprite plus the exact snippets to use." },
    ],
    faq: [
      { q: "What happens if an icon has no viewBox?", a: "It is skipped. A width and height are used to derive a viewBox when both are simple numbers; without either there is no sensible crop, so the file is reported rather than half-used." },
      { q: "Are duplicate ids a problem?", a: "They would be — two symbols with one id cannot both be referenced. The generator renames the later one (icon-2, icon-3 …) and says so in the warnings." },
      { q: "Can a sprite include external images or fonts?", a: "No. A sprite is inline markup, so <image href=\"https://…\"> and webfont references cannot resolve. The tool flags any file that contains one." },
      { q: "How do I colour an icon?", a: "Set fill or stroke to currentColor in the source icon and the use site inherits the text colour. Hard-coded fill values will stay as they are." },
      { q: "Is anything uploaded?", a: "No. The files are read as text and combined in your browser." },
    ],
    relatedTools: ["svg-optimizer", "svg-to-react-converter", "svg-editor", "svg-to-image-converter", "png-to-svg"],
  },

  "svg-to-image-converter": {
    title: "SVG to Image Converter",
    desc: "Render an SVG file to PNG, JPEG or WebP at the size you pick.",
    icon: "🖼️",
    category: CATEGORIES.converter,
    seoTitle: "SVG to PNG — Free Online Image Converter",
    seoDesc: "Render an SVG to PNG, JPEG or WebP at the size you choose. Runs in your browser — no upload, no sign-up. Inline any external image, font or CSS first.",
    seoKeywords: [
      "svg to png converter",
      "svg to jpg online free",
      "svg to webp converter",
      "render svg at custom size",
      "svg rasterizer browser",
      "convert svg to image free",
      "svg to png transparent",
      "svg to jpeg with white background",
      "svg export png online",
      "free svg converter no signup",
      "svg to bitmap tool",
      "convert svg at 2x resolution",
    ],
    description:
      "<p>Drop an SVG and get a raster image at the width you choose — PNG with transparency, JPEG on a white matte, or WebP. Vector source means the output stays sharp at any size, so the default 1024 px is only a suggestion.</p>" +
      "<p>A real limitation to know before you start: an SVG rendered through an image element is an isolated document, so anything it <em>links to</em> — an external image, a webfont, a stylesheet at a URL — is not loaded. If your file references one of those, the tool says so in a notice and you should inline the asset first for an exact result. Scripts inside the SVG never run either.</p>" +
      "<p>Rendering happens in your browser with the canvas API: nothing is uploaded, and files above 5 MB are refused rather than slowly chewed through.</p>",
    howToUse: [
      { heading: "Drop the SVG", text: "One .svg file, up to 5 MB." },
      { heading: "Choose a width and format", text: "Any width up to 4096 px; the height follows the aspect ratio." },
      { heading: "Read the notice", text: "If the file references an external asset, the notice tells you it was not loaded." },
      { heading: "Download", text: "PNG keeps transparency; JPEG is filled with white because the format has no alpha." },
    ],
    useCases: [
      { title: "Social images", text: "Rasterise a logo at the exact size a platform asks for." },
      { title: "Docs and slides", text: "Some tools only accept bitmaps — export at 2× and it still looks sharp." },
      { title: "Thumbnails", text: "Generate a small PNG from a vector master." },
    ],
    faq: [
      { q: "Why are my linked images or fonts missing?", a: "A rasterised SVG is isolated: external images, webfonts and remote CSS are not fetched. Inline them into the SVG first — the tool warns you when it spots such a reference." },
      { q: "Does it keep transparency?", a: "PNG and WebP do. JPEG has no alpha channel, so the background is filled with white." },
      { q: "How large can the output be?", a: "Up to 4096 px on the longest side. Beyond that browsers refuse to allocate the canvas." },
      { q: "Do scripts inside the SVG run?", a: "No. Scripts are never executed when an SVG is used as an image, which is also what makes this safe." },
      { q: "Is my file uploaded?", a: "No. The SVG is rasterised with the canvas API in your browser." },
    ],
    relatedTools: ["png-to-svg", "svg-optimizer", "svg-to-react-converter", "image-convert", "svg-editor"],
  },

  "svg-to-react-converter": {
    title: "SVG to React Converter",
    desc: "Turn SVG markup into a JSX or TSX component with props spread.",
    icon: "⚛️",
    category: CATEGORIES.dev,
    seoTitle: "SVG to React — Free JSX Component Maker",
    seoDesc: "Turn SVG markup into a JSX or TSX component: attribute names mapped, style converted, scripts stripped. Runs in your browser — no upload, and no sign-up.",
    seoKeywords: [
      "svg to react component",
      "svg to jsx converter",
      "svg to tsx generator",
      "convert svg to react free",
      "svg icon react component maker",
      "svg to react online",
      "jsx svg attribute mapping",
      "svg to react no signup",
      "react icon generator",
      "svg to component browser",
      "svg to react memo",
      "free svg jsx converter",
    ],
    description:
      "<p>Paste SVG markup and get a React component back: attribute names mapped to JSX (class to className, stroke-width to strokeWidth, xlink:href to xlinkHref and so on), a style string turned into an object literal, and the root <code>&lt;svg&gt;</code> receiving <code>{...props}</code> so you can pass className, width and aria attributes.</p>" +
      "<p>Safety is handled rather than assumed: any <code>&lt;script&gt;</code> element and every <code>on*</code> event attribute is removed, with a warning telling you what went. <code>xmlns</code> declarations are dropped because JSX does not need them.</p>" +
      "<p>Switch between TypeScript and plain JavaScript, choose the component name, and optionally wrap the result in <code>React.memo</code>. There is no props type inference — a TSX component simply types its props as <code>SVGProps&lt;SVGSVGElement&gt;</code>. All of it happens in your browser with nothing uploaded.</p>",
    howToUse: [
      { heading: "Paste the SVG", text: "Whole file or a single <svg> element — the markup only, not a URL." },
      { heading: "Name the component", text: "Anything that is a valid identifier; anything else falls back to SvgIcon." },
      { heading: "Pick TSX or JSX", text: "And tick memo if the icon is rendered in a list." },
      { heading: "Copy or download", text: "Take the code as text or as a .tsx file." },
    ],
    useCases: [
      { title: "Icon components", text: "Move a designer's SVG into a typed component in seconds." },
      { title: "Inline critical icons", text: "Ship an icon inside the bundle instead of an extra request." },
      { title: "Cleaning a pasted SVG", text: "Strip the scripts and event handlers that come with an exported file." },
    ],
    faq: [
      { q: "Which attributes get renamed?", a: "A fixed whitelist plus a general kebab-to-camelCase fallback: class to className, for to htmlFor, xlink:href to xlinkHref, and things like stroke-width, fill-rule, clip-path and stop-color." },
      { q: "What happens to a style string?", a: "Simple name:value pairs become a JSX object literal with camelCased keys. Anything more exotic than that is dropped, so check complex styles by hand." },
      { q: "Are props typed?", a: "The component takes SVGProps<SVGSVGElement> and spreads it onto the root <svg>. Nothing is inferred per-attribute — that would need an AST." },
      { q: "Why was my <script> removed?", a: "Because a React component must not execute SVG scripts, and event attributes like onclick would not work as written anyway. The warning lists what was stripped." },
      { q: "Is anything uploaded?", a: "No. The transform is a string rewrite in your browser." },
    ],
    relatedTools: ["svg-optimizer", "svg-sprite-generator", "svg-to-image-converter", "curl-to-code", "html-formatter"],
  },

  "batch-image-converter": {
    title: "Batch Image Converter",
    desc: "Convert HEIC, AVIF, PNG, JPG or WebP in bulk and get a ZIP.",
    icon: "📦",
    category: CATEGORIES.image,
    seoTitle: "Batch Image Converter — Free ZIP Download",
    seoDesc: "Convert up to 30 images to JPG, PNG or WebP, including HEIC, and download one ZIP. Runs in your browser — nothing is uploaded, no sign-up needed at all.",
    seoKeywords: [
      "batch image converter",
      "convert multiple images to jpg",
      "heic to jpg batch converter",
      "bulk image converter free",
      "png to webp batch online",
      "convert images zip download",
      "heic converter no upload",
      "batch webp converter",
      "convert 30 images at once",
      "free bulk image converter",
      "multiple png to jpg",
      "heic to png batch",
    ],
    description:
      "<p>Convert up to 30 images in one go to JPEG, PNG or WebP, with a quality slider and an optional cap on the longest side. Pick your files, press convert, and download everything as one ZIP — or read the per-file sizes first.</p>" +
      "<p>HEIC goes through the existing dynamic decoder module (about 1.3 MB, downloaded the first time it is actually needed), AVIF support depends on whether your browser can decode it, and TIFF is not supported here — that one is pointed at the Universal File Converter rather than silently failing.</p>" +
      "<p>A failed file never blocks the batch: the rest still convert and the failure list names each problem. Everything runs locally; the only network request in the whole flow is the HEIC module, and your images are never uploaded.</p>",
    howToUse: [
      { heading: "Drop your images", text: "Up to 30 files, including HEIC from an iPhone." },
      { heading: "Choose format and quality", text: "JPEG, PNG or WebP, plus a quality slider and a longest-side cap." },
      { heading: "Convert", text: "Progress is shown per file. A failure is listed and does not stop the rest." },
      { heading: "Download the ZIP", text: "One archive with every converted file, or check the size table first." },
    ],
    useCases: [
      { title: "iPhone photos", text: "Turn a folder of HEIC shots into JPEGs a website will accept." },
      { title: "Site weight", text: "Batch-convert PNGs to WebP and see the size saving per file." },
      { title: "Resizing for email", text: "Cap the longest side at 1600 px and drop the quality to shrink a batch." },
    ],
    faq: [
      { q: "Does it convert HEIC?", a: "Yes, through a 1.3 MB decoder module that downloads the first time you convert a HEIC file. It is a lossy conversion — the output is a normal JPEG, PNG or WebP, not a lossless copy." },
      { q: "Why does my TIFF fail?", a: "TIFF is deliberately not supported in this batch tool. The Universal File Converter handles TIFF input; the failure list tells you that rather than leaving a blank gap." },
      { q: "What about AVIF?", a: "Decoding an AVIF depends on the browser. Recent Chrome, Firefox and Safari can; if yours cannot, the file appears in the failure list with the reason." },
      { q: "How many files can I convert?", a: "30 per batch and 30 MB each. Each file is decoded and re-encoded in sequence, so a larger batch simply takes longer." },
      { q: "Is anything uploaded?", a: "No. Decoding and encoding happen in your browser; the ZIP is assembled locally too." },
    ],
    relatedTools: ["batch-image", "image-convert", "image-resize", "image-compress", "aspect-ratio-calculator", "similar-photo-finder", "universal-converter"],
  },

  "camera": {
    title: "Camera",
    desc: "Take a photo or short video from your camera and download it.",
    icon: "📸",
    category: CATEGORIES.image,
    seoTitle: "Camera — Free Online Webcam Photo Tool",
    seoDesc: "Take a photo or a short clip from your webcam and download it as PNG, JPEG, WebM or MP4. Runs in your browser — nothing is uploaded or stored anywhere.",
    seoKeywords: [
      "online camera photo tool",
      "take a photo with webcam",
      "webcam photo capture browser",
      "camera online free no signup",
      "take a picture online now",
      "record short clip webcam",
      "webcam capture png jpeg",
      "online camera download photo",
      "free webcam camera tool",
      "browser photo capture",
      "take a selfie online free",
      "camera capture no upload",
    ],
    description:
      "<p>Take a photo with your webcam and download it as PNG or JPEG, or record a short clip and save it as WebM or MP4 depending on your browser. The preview is live, and nothing is captured until you press the shutter.</p>" +
      "<p>You are asked first and given the browser's own permission prompt only after you press the button. If permission is refused you get a readable explanation and a retry, with a note on where to re-enable it; when you press Stop and release the camera is genuinely freed, so the indicator light goes out.</p>" +
      "<p>Photos are drawn from the video stream straight to a canvas and encoded in the tab. Clips are recorded with MediaRecorder, which means no audio unless the microphone track was granted, and the clip lives in memory until you stop — a reminder appears after a minute. Nothing is uploaded and nothing is stored.</p>",
    howToUse: [
      { heading: "Allow the camera", text: "Press Allow camera and confirm the browser prompt. Nothing is captured before that." },
      { heading: "Take a photo", text: "Pick PNG or JPEG and press the shutter — the file downloads immediately." },
      { heading: "Or record a clip", text: "Press Record clip, then Stop. The file downloads as WebM or MP4, whichever your browser encodes." },
      { heading: "Release the camera", text: "Press Stop and release when you are done so the device is free for other apps." },
    ],
    useCases: [
      { title: "Profile pictures", text: "Grab a quick snapshot and crop it with the circle cropper." },
      { title: "Document a receipt", text: "Photograph a paper slip without granting a photo library app access." },
      { title: "Quick video note", text: "Record a short clip of yourself to send to a colleague." },
    ],
    faq: [
      { q: "Is my photo or clip uploaded?", a: "No. The capture is drawn to a canvas and encoded in your browser, then downloaded straight to your device." },
      { q: "Why does the clip have no sound?", a: "A clip is recorded from the camera stream plus the microphone track if it was granted. If you denied the microphone, the clip is silent." },
      { q: "What format is the video?", a: "Whatever MediaRecorder can encode: WebM in Chrome and Firefox, MP4 in Safari. The current format is shown next to the buttons." },
      { q: "Does it need HTTPS?", a: "Yes. Browsers only allow camera access on secure origins, so the tool will not work over plain HTTP or from a local file." },
      { q: "What if the camera is already in use?", a: "You get a message that the device could not be opened, with a suggestion to close whatever else is using it and retry." },
    ],
    relatedTools: ["webcam-test", "screen-recorder", "circle-image-cropper", "image-crop", "image-resize", "id-photo", "quote-image-maker"],
  },

  "image-combiner": {
    title: "Image Combiner",
    desc: "Join images side by side, stacked or in a grid, then download.",
    icon: "🧷",
    category: CATEGORIES.image,
    seoTitle: "Image Combiner — Free Online Image Joiner",
    seoDesc: "Join up to 12 images side by side, stacked or in a grid, with spacing and a background colour. Runs in your browser — no upload, and no sign-up needed.",
    seoKeywords: [
      "image combiner online free",
      "join images side by side",
      "combine two photos into one",
      "merge images vertically",
      "image joiner free",
      "put photos in a grid online",
      "combine images no signup",
      "side by side photo maker",
      "image collage combiner",
      "join screenshots together",
      "free image merger browser",
      "stack images online",
    ],
    description:
      "<p>Drop up to twelve images and join them side by side, stacked vertically, or in a grid with a column count you choose. Spacing and background colour are adjustable, and the result downloads as a PNG at 1× or 2× resolution.</p>" +
      "<p>Each image is cropped to fill its cell the way <code>object-fit: cover</code> does, so proportions are kept and the cell is always filled. That is a deliberate trade: it gives a tidy result without any manual positioning, and it can crop the edges of a photo that does not match the cell shape.</p>" +
      "<p>Everything happens on a canvas in your browser — the images never leave the device, and there is no account. A layout that would exceed 16000 px on a side is refused, because browsers will not allocate a canvas that large.</p>",
    howToUse: [
      { heading: "Add your images", text: "Up to 12 files, in any common format. They fill the cells in the order listed." },
      { heading: "Choose a direction", text: "Side by side, stacked, or a grid with 1 to 6 columns." },
      { heading: "Adjust spacing and background", text: "The gap slider and background colour show immediately in the preview." },
      { heading: "Export the PNG", text: "Press Export PNG at 1× or 2× and the file downloads from your browser." },
    ],
    useCases: [
      { title: "Before and after", text: "Put two versions of a photo side by side with a clean gutter." },
      { title: "Screenshot comparisons", text: "Stack two captures vertically to show a change." },
      { title: "Simple mood boards", text: "Arrange a handful of images in a fixed grid for a quick review." },
    ],
    faq: [
      { q: "Why are the edges of my photos cut off?", a: "Each image is cropped to fill its cell (cover) rather than stretched, so a photo with a different aspect ratio loses the overflow. Choose a layout that matches your images to avoid it." },
      { q: "Can I drag images to arbitrary positions?", a: "No. This is a grid combiner, not a free-form editor. For arbitrary placement use the Photo Collage Maker, which has the same grid maths." },
      { q: "What is the size limit?", a: "16000 px on either side, which is the browser canvas ceiling. The tool refuses the layout with an explanation instead of silently producing a blank image." },
      { q: "Are my images uploaded?", a: "No. Every image is decoded into the tab and drawn on a canvas here." },
      { q: "Can I combine more than 12 images?", a: "Not in one go. Combine in groups and then combine the resulting files." },
    ],
    relatedTools: ["photo-collage-maker", "image-split", "screenshot-stitcher", "batch-image", "image-resize", "image-border"],
  },

  "circle-image-cropper": {
    title: "Circle Image Cropper",
    desc: "Crop any photo into a clean circle with a transparent PNG.",
    icon: "⭕",
    category: CATEGORIES.image,
    seoTitle: "Circle Image Cropper — Free Circle Crop",
    seoDesc: "Crop any photo into a circle with a transparent PNG background, at 64 to 1024 pixels. Runs in your browser — no upload, no newsletter form, no sign-up.",
    seoKeywords: [
      "circle crop image online",
      "crop photo to circle free",
      "circular profile picture maker",
      "round image crop transparent png",
      "circle avatar generator",
      "crop image into circle no signup",
      "round photo maker online",
      "circle mask png export",
      "profile picture circle crop",
      "free circle cropper browser",
      "make image round online",
      "transparent circle cutout",
    ],
    description:
      "<p>Crop a photo into a clean circle and download it as a transparent PNG. Zoom and nudge the image with sliders until the subject sits where you want, then export at 64, 128, 256, 512 or 1024 pixels.</p>" +
      "<p>The circular edge is anti-aliased by pixel coverage rather than a hard cut, so the rim does not stair-step on a photo without a matching colour behind it. Everything outside the circle is fully transparent, which is what makes the PNG drop cleanly onto any background.</p>" +
      "<p>It produces a circle and only a circle — no ellipse, no rounded rectangle — and PNG only, because JPEG would throw the transparency away. The crop runs on a canvas in your browser and nothing is uploaded.</p>",
    howToUse: [
      { heading: "Load a photo", text: "One image. It is scaled to cover the square canvas to start with." },
      { heading: "Zoom and shift", text: "The zoom slider plus the X and Y sliders move the subject inside the circle." },
      { heading: "Pick a size", text: "64 to 1024 pixels square. 512 is a good default for avatars." },
      { heading: "Export the PNG", text: "Download at 1× or 2×. Corners are transparent, so it layers on any background." },
    ],
    useCases: [
      { title: "Profile pictures", text: "Many sites round the avatar themselves; feeding them a circular PNG is safer." },
      { title: "Team pages", text: "Make a consistent set of round headshots at the same size." },
      { title: "Icon bases", text: "Use a circular cutout as the base for a badge or favicon." },
    ],
    faq: [
      { q: "Can I make an oval or a rounded rectangle?", a: "No. The tool produces a true circle only — that keeps the output predictable and the maths trivial to explain." },
      { q: "Why can I not export a JPEG?", a: "Because JPEG has no transparency, so the area outside the circle would have to be filled with a colour. Exporting PNG keeps it transparent, which is what a circular crop is for." },
      { q: "How small can the output be?", a: "64 × 64. Below that the anti-aliased rim is most of the image and the result looks soft." },
      { q: "Is the edge jagged?", a: "No. Each edge pixel's alpha is computed from how much of it the circle covers, so the rim is smooth at any zoom." },
      { q: "Is my photo uploaded?", a: "No. The crop and mask happen on a canvas in your browser." },
    ],
    relatedTools: ["image-crop", "image-create-transparent", "image-resize", "image-favicon", "id-photo", "remove-bg"],
  },

  "quote-image-maker": {
    title: "Quote Image Maker",
    desc: "Turn text into a shareable quote image you can download.",
    icon: "❝",
    category: CATEGORIES.image,
    seoTitle: "Quote Image Maker — Free Quote Generator",
    seoDesc: "Turn text into a shareable quote image with your own colours, size and alignment. Runs in your browser — no upload, no account needed, no watermark added.",
    seoKeywords: [
      "quote image maker",
      "quote generator from text",
      "text to image online free",
      "quote card maker free",
      "convert text to picture online",
      "inspirational quote image generator",
      "social quote graphic maker",
      "text on image generator free",
      "quote picture creator browser",
      "free quote card generator",
      "make quote image no signup",
      "shareable quote image maker",
    ],
    description:
      "<p>Type a quote, add an attribution, pick a background and a text colour, and get a shareable image at 1080 × 1080, 1200 × 630 or 1600 × 900. Alignment, text size and margin are adjustable and the text wraps to fit automatically.</p>" +
      "<p>The typeface is whatever the system provides — no webfont is downloaded at any point. That keeps the page fast and offline-friendly, but it also means the exact glyphs depend on the device that renders the image, which the page says plainly.</p>" +
      "<p>It is deliberately a simple typographic tool: one block of text with one colour, plus an attribution line. There is no rich text, no per-word styling and no background photograph. Everything is drawn on a canvas in your browser and nothing is uploaded.</p>",
    howToUse: [
      { heading: "Type the quote", text: "Line breaks are respected; long lines wrap automatically inside the margin." },
      { heading: "Add an attribution", text: "Optional — it is drawn smaller underneath in the same colour." },
      { heading: "Pick colours and size", text: "Choosing a dark background flips the ink to light automatically; you can override it." },
      { heading: "Export the PNG", text: "Download at 1× or 2×. There is no watermark on the output." },
    ],
    useCases: [
      { title: "Social posts", text: "Make a 1080 × 1080 quote card for a feed or a story." },
      { title: "Link cards", text: "1200 × 630 matches the standard Open Graph size." },
      { title: "Slide fillers", text: "Drop a short quotation into a deck at a matching colour." },
    ],
    faq: [
      { q: "Why does the text look different on my phone?", a: "Because only system fonts are used — nothing is downloaded. The same settings rendered on two devices can use two different typefaces." },
      { q: "Can I use my own font?", a: "Not on this page. Loading a font file would mean either a network request or asking you to upload one, and the tool is built to do neither." },
      { q: "Are emoji supported?", a: "Whatever the system font can draw will appear. Monochrome and colour emoji render differently across platforms." },
      { q: "Does it add a watermark?", a: "No. The exported PNG is exactly the quote and the background you set." },
      { q: "Can I use a photo as the background?", a: "No. This maker is colour-background only — use the Photo Collage Maker or Image Combiner if you need photos in the output." },
    ],
    relatedTools: ["image-generate-memes", "photo-collage-maker", "image-watermark", "image-border", "camera", "signature-maker"],
  },

  "image-color-replacer": {
    title: "Image Color Replacer",
    desc: "Swap one colour for another, or make it transparent, with tolerance.",
    icon: "🎯",
    category: CATEGORIES.image,
    seoTitle: "Image Color Replacer — Free Online Tool",
    seoDesc: "Click a pixel to pick a colour, set a tolerance and replace it globally — or make it transparent. Runs in your browser — no upload, no sign-up at all.",
    seoKeywords: [
      "replace colour in image online",
      "color replacer photo free",
      "swap background colour image",
      "make a colour transparent in png",
      "image colour swap tool",
      "replace white background online",
      "click to pick colour replace",
      "color replace with tolerance",
      "free image recolour browser",
      "change background colour photo",
      "replace black with white image",
      "image colour changer free",
    ],
    description:
      "<p>Load an image, click the colour you want to change, then choose what replaces it — another colour, or transparency — with a tolerance slider that decides how close a pixel has to be to count as a match.</p>" +
      "<p>The match is <em>global</em>, not a connected-region wand: every pixel within the tolerance changes, wherever it sits in the image. That is what makes it fast for a flat background, and also what to watch out for — the same colour elsewhere will change too, and a high tolerance starts catching neighbours.</p>" +
      "<p>Anti-aliased edges are the honest limitation: a soft edge between two colours is a gradient, so a single tolerance always leaves a fringe of in-between pixels. Everything runs on a canvas in your browser and nothing is uploaded.</p>",
    howToUse: [
      { heading: "Load the image", text: "One photo or graphic. Click anywhere on it to sample the colour you want to change." },
      { heading: "Set the tolerance", text: "0 replaces one exact colour; 40 catches near-neighbours; higher values get aggressive fast." },
      { heading: "Pick the replacement", text: "A colour from the picker, or tick the box to make the match transparent." },
      { heading: "Export the PNG", text: "Download at 1× or 2×. Transparency survives only as PNG." },
    ],
    useCases: [
      { title: "Flat backgrounds", text: "Turn a solid white background transparent for a logo." },
      { title: "Colour variants", text: "Swap a brand colour for a second palette without a graphics editor." },
      { title: "Diagram fixes", text: "Change one highlight colour across a whole screenshot." },
    ],
    faq: [
      { q: "Does it only change the area I clicked?", a: "No. Every pixel within the tolerance changes, anywhere in the image. That is a global replace, not a wizard/wand selection." },
      { q: "Why are there still coloured edges?", a: "Because anti-aliased edges are a blend of the two colours. Pixels in the middle of that gradient are outside your tolerance; raising the tolerance starts recolouring more but also catches unrelated colours." },
      { q: "Can I make a colour transparent?", a: "Yes — tick the box and matched pixels become fully transparent. Export as PNG, since JPEG would fill them in." },
      { q: "How do I pick an exact colour?", a: "Click the pixel on the canvas. The sampled value is shown as a hex code next to the swatch, so you can confirm it before replacing." },
      { q: "Is my image uploaded?", a: "No. Sampling and replacement happen in your browser." },
    ],
    relatedTools: ["color-picker", "color-converter", "image-color-palette", "image-color-adjust", "image-create-transparent", "color-blindness-simulator"],
  },

  "image-sharpener": {
    title: "Image Sharpener",
    desc: "Increase edge contrast to sharpen a soft photo or scan.",
    icon: "🔪",
    category: CATEGORIES.image,
    seoTitle: "Image Sharpener — Free Online Sharpening",
    seoDesc: "Sharpen a soft photo or scan with a strength slider and an A/B switch, then export a PNG. Runs in your browser — no upload, no sign-up, pixels stay local.",
    seoKeywords: [
      "image sharpener online free",
      "sharpen photo online",
      "unsharp mask tool",
      "make image sharper free",
      "sharpen blurry scan",
      "photo sharpening browser",
      "increase edge contrast image",
      "sharpen image no upload",
      "free sharpening tool",
      "sharpen text in screenshot",
      "convolution sharpening online",
      "image clarity enhancer",
    ],
    description:
      "<p>A strength slider and an A/B switch: sharpen a soft photo or a scanned page with a 3×3 convolution, then flip back to the original to see how much of the improvement is real.</p>" +
      "<p>Be clear about what kind of sharpening this is. It is a classic unsharp convolution — the centre pixel is boosted and its four neighbours subtracted — not an AI model and not a deconvolution. It cannot recover detail that was never captured; it raises edge contrast, which also raises noise and JPEG artefacts.</p>" +
      "<p>At 0% strength the output is a byte-identical copy of the input, which is a useful way to confirm that nothing else is touching the pixels. The tool works at the original resolution — it does not upscale — and runs entirely in your browser with nothing uploaded.</p>",
    howToUse: [
      { heading: "Load the image", text: "A photo, screenshot or scan up to 2400 px on the long side." },
      { heading: "Raise the strength", text: "Start around 40–80%. Beyond 120% the noise usually becomes worse than the gain." },
      { heading: "Compare with A/B", text: "The checkbox shows the untouched original at the same size." },
      { heading: "Export the PNG", text: "Download at 1× or 2×. PNG keeps the result lossless." },
    ],
    useCases: [
      { title: "Scanned text", text: "Make the letter edges crisper before printing a page scan." },
      { title: "Slightly soft photos", text: "Recover perceived crispness after a downscale or a cheap lens." },
      { title: "Screenshot legibility", text: "Sharpen a screenshot before putting it in documentation." },
    ],
    faq: [
      { q: "Will this unblur a motion-blurred photo?", a: "No. Motion blur destroys information; a 3×3 convolution only raises local contrast. Real deblurring needs deconvolution and knowledge of the blur kernel." },
      { q: "Why did the noise get worse?", a: "Because sharpening amplifies every local difference, including sensor noise and JPEG blocks. Lower the strength, or apply it after noise reduction." },
      { q: "Does it increase resolution?", a: "No. The output has the same number of pixels. If you need more pixels, that is upscaling — a different operation." },
      { q: "What does 0% do?", a: "Nothing at all: the output is byte-identical to the input. It is there so you can confirm the pipeline is clean." },
      { q: "Is anything uploaded?", a: "No. The convolution runs on a canvas in your browser." },
    ],
    relatedTools: ["image-upscale", "image-color-adjust", "image-perspective-corrector", "image-compress", "image-rotate"],
  },

  "image-perspective-corrector": {
    title: "Image Perspective Corrector",
    desc: "Straighten a photo of a document by dragging its four corners.",
    icon: "📐",
    category: CATEGORIES.image,
    seoTitle: "Image Perspective — Free Deskew Tool",
    seoDesc: "Straighten a photographed document by dragging its four corners and get a flat rectangle back. Local perspective warp — no upload, no sign-up, no OCR.",
    seoKeywords: [
      "perspective corrector image",
      "deskew photo online free",
      "straighten scanned document photo",
      "keystone correction image",
      "fix perspective of a photo",
      "document scanner crop corners",
      "rectify image perspective tool",
      "unwarp photo corners",
      "homography image tool",
      "scan document from photo free",
      "perspective rectify no signup",
      "correct skewed photo online",
    ],
    description:
      "<p>Photograph a page at an angle, drag the four corners of the page onto its actual edges, and get a flat rectangle back. The transform is a proper homography — a real perspective correction, not a four-corner stretch — so converging lines become parallel again.</p>" +
      "<p>Every output pixel is reverse-sampled from the source with bilinear interpolation, which is why there are no holes in the result. You can set the output size yourself or let the tool estimate it from the image, and the longest side is capped at 4000 px.</p>" +
      "<p>The corners are always manual: there is no automatic edge detection, no shadow or glare removal and no binarisation. What this tool does is geometry, and it does it locally in your browser — the photo is never uploaded.</p>",
    howToUse: [
      { heading: "Load the photo", text: "A picture of a document taken at an angle. At least 64 px on a side." },
      { heading: "Drag the four corners", text: "Pull each handle onto a corner of the page. The numeric fields beside them are equivalent and keyboard-usable." },
      { heading: "Check the result", text: "The rectified rectangle updates live. Adjust the corners until the text is level." },
      { heading: "Set the size and export", text: "Estimate the size automatically or type one, then export the PNG." },
    ],
    useCases: [
      { title: "Scanned documents", text: "Turn an angled phone photo of a receipt into a flat, readable image." },
      { title: "Whiteboard photos", text: "Rectify a whiteboard shot taken from one side of the room." },
      { title: "Signage", text: "Flatten a photo of a poster or a sign for a design mockup." },
    ],
    faq: [
      { q: "Does it find the document edges automatically?", a: "No. All four corners are placed by hand, which is why the tool also offers numeric corner fields — a wrong automatic guess is harder to fix than a handle you simply drag." },
      { q: "Will it remove shadows or glare?", a: "No. This is a geometric transform only. Lighting correction and binarisation are out of scope." },
      { q: "Why is the output capped at 4000 px?", a: "Beyond that the canvas allocation becomes unreliable in browsers. The cap applies to the longest side." },
      { q: "What happens if the corners cross?", a: "The homography has no valid solution and you get a message asking you to move the corners apart, rather than a garbled image." },
      { q: "Is my photo uploaded?", a: "No. The warp runs on a canvas in your browser." },
    ],
    relatedTools: ["image-sharpener", "image-crop", "image-rotate", "image-beautify-screenshots", "image-combiner"],
  },

  "color-blindness-simulator": {
    title: "Color Blindness Simulator",
    desc: "Preview a photo as protan, deutan or tritan colour vision.",
    icon: "👓",
    category: CATEGORIES.image,
    seoTitle: "Color Blindness Simulator — Free Online",
    seoDesc: "Preview an image as protan, deutan or tritan colour vision with a severity slider and A/B switch. Runs in your browser — no upload, no sign-up needed.",
    seoKeywords: [
      "color blindness simulator",
      "deuteranopia simulator online",
      "protanopia preview tool",
      "tritanopia simulator free",
      "colour blind filter image",
      "colour vision deficiency preview",
      "accessibility colour check",
      "simulate colour blindness online",
      "cvd simulator browser",
      "design accessibility colour tool",
      "free colour blind filter",
      "machado matrix simulator",
    ],
    description:
      "<p>Load an image and see it as protan, deutan or tritan colour vision, with a severity slider from 0% to 100% and an A/B switch to flip back to the original. Useful for checking whether a chart, a map or a status badge still reads when colour is unreliable.</p>" +
      "<p>The simulation uses the Machado, Oliveira and Fernandes (2009) matrices, interpolated linearly between identity and the full matrix — so 0% is exactly the original and 100% is the published matrix. Only those three types are modelled; total colour blindness, monochromacy and blue-cone monochromacy are not.</p>" +
      "<p>This is an approximation for design review, not a diagnosis. If you are checking your own vision, see an optometrist. The simulation runs on a canvas in your browser and the image is never uploaded.</p>",
    howToUse: [
      { heading: "Load an image", text: "A screenshot, a chart or a photo — anything whose colour you rely on." },
      { heading: "Pick a type", text: "Protan (red cone), deutan (green cone) or tritan (blue cone)." },
      { heading: "Slide the severity", text: "0% is the untouched image, 100% is the full simulation. Real deficiency varies continuously." },
      { heading: "Check with A/B", text: "Toggle the checkbox to compare against the original, then export the simulated PNG." },
    ],
    useCases: [
      { title: "Chart accessibility", text: "Check whether a red/green chart is readable for a deutan viewer." },
      { title: "UI status colours", text: "See whether error and success states stay distinguishable without hue." },
      { title: "Map design", text: "Confirm that a colour scale still shows its ordering under simulation." },
    ],
    faq: [
      { q: "Is this a medical test?", a: "No. It is a mathematical approximation used for design review. It cannot diagnose anything — if you have concerns about your colour vision, see an optometrist." },
      { q: "Which matrices are used?", a: "The Machado, Oliveira & Fernandes (2009) matrices for protan, deutan and tritan at severity 1.0, interpolated with the identity by the severity slider." },
      { q: "Why does 0% return the original exactly?", a: "Because severity 0 is handled as an identity matrix rather than an interpolated approximation — 0.367322 must not become 0.3673219999999999." },
      { q: "Does it cover all types of colour blindness?", a: "No. Only protan, deutan and tritan are modelled. Total colour blindness, monochromacy and blue-cone monochromacy are out of scope." },
      { q: "Is my image uploaded?", a: "No. The matrix is applied on a canvas in your browser." },
    ],
    relatedTools: ["color-converter", "color-contrast", "image-color-adjust", "image-color-replacer", "color-picker"],
  },

  "image-redactor": {
    title: "Image Redactor",
    desc: "Blur, pixelate or cover parts of a screenshot and save a copy.",
    icon: "⬛",
    category: CATEGORIES.image,
    seoTitle: "Image Redactor — Free Online Blur Tool",
    seoDesc: "Cover, blur or pixelate parts of a screenshot and save a copy. Solid fill is the only safe redaction, and the page says so. No upload, in your browser.",
    seoKeywords: [
      "redact image online free",
      "blur part of a screenshot",
      "pixelate text in image",
      "hide information in screenshot",
      "censor image online",
      "black out text in picture",
      "redaction tool browser",
      "cover sensitive data screenshot",
      "blur license plate photo",
      "free image redactor no signup",
      "redact screenshot before sharing",
      "image censor tool free",
    ],
    description:
      "<p>Load a screenshot or photo and drag over anything that should not be shared. Each box can be covered with a solid fill, pixelated, or blurred, and every box can be undone one at a time before you export a copy.</p>" +
      "<p>The important distinction is stated in the tool, not hidden in a README: only a <strong>solid fill</strong> is a real redaction. A blur or a pixelation is a visual obfuscation that has been reversed in published attacks, so for a password, a card number or a face that must not be recovered, use the solid fill.</p>" +
      "<p>There is no automatic face or text detection — this is a manual tool. The screenshot is read into a canvas in your browser, the boxes are applied there, and the exported PNG never leaves the device.</p>",
    howToUse: [
      { heading: "Load the screenshot", text: "One image. It becomes the canvas you draw on." },
      { heading: "Pick how to hide", text: "Solid fill for real redaction; pixelate or blur only when the data is not sensitive." },
      { heading: "Drag over what to hide", text: "Each drag adds a box. Undo removes the last one; Clear all removes every box." },
      { heading: "Export the PNG", text: "The exported copy has the redaction baked into the pixels — the original behind it is gone." },
    ],
    useCases: [
      { title: "Bug reports", text: "Hide a customer's email and token before pasting a screenshot into an issue." },
      { title: "Tutorials", text: "Cover an account name in a step-by-step guide." },
      { title: "Support tickets", text: "Share an error screen without leaking internal hostnames." },
    ],
    faq: [
      { q: "Is blur enough to hide something?", a: "Not for anything that matters. Published attacks recover text from blurred and pixelated screenshots. Use the solid fill for passwords, card numbers, faces and personal data." },
      { q: "Is the data really gone from the exported file?", a: "Yes for a solid fill: those pixels are overwritten before the PNG is encoded, so the original values are not in the file. Blur and pixelate also overwrite, but the information survives in a recoverable form." },
      { q: "Does it find faces or text automatically?", a: "No. Every box is drawn by hand, which is why the automatic-redaction tool stays on the deferred list rather than being half-built." },
      { q: "Can I undo after exporting?", a: "Within the tool, yes — Undo removes the last box. Once you export, the redacted pixels are what is in the file." },
      { q: "Is my screenshot uploaded?", a: "No. Everything happens on a canvas in your browser." },
    ],
    relatedTools: ["image-perspective-corrector", "screenshot-stitcher", "image-watermark", "image-strip-metadata", "ai-watermark-remover", "image-compress"],
  },

  "screenshot-stitcher": {
    title: "Screenshot Stitcher",
    desc: "Join overlapping screenshots into one long vertical image.",
    icon: "🧵",
    category: CATEGORIES.image,
    seoTitle: "Screenshot Stitcher — Free Long Image Tool",
    seoDesc: "Join overlapping screenshots into one long vertical image, with automatic overlap detection and a manual override. Runs in your browser, no upload needed.",
    seoKeywords: [
      "screenshot stitcher online",
      "join screenshots into one image",
      "combine scrolling screenshots",
      "stitch long screenshot free",
      "merge screenshots vertically",
      "long screenshot maker",
      "screenshot overlap joiner",
      "seamless scrolling capture",
      "combine multiple screenshots",
      "free screenshot stitcher",
      "long page screenshot maker",
      "screenshot merger browser",
    ],
    description:
      "<p>Drop a set of overlapping screenshots taken while scrolling and get one long image back. The tool compares rows from the bottom of each screenshot with rows at the top of the next one and removes the repeated band, so the result reads as a single continuous page.</p>" +
      "<p>The overlap detection is a heuristic — row hashes compared from the bottom up with a tolerance you can adjust. A sticky header, a scrollbar or a video that moved between captures can fool it, which is exactly why the page also offers a manual overlap field that overrides the estimate for every join.</p>" +
      "<p>All screenshots must have the same width; anything else is skipped with a reason rather than squeezed. The whole stitch happens on a canvas in your browser, nothing is uploaded, and a result taller than 16000 px is refused because the browser cannot allocate that canvas.</p>",
    howToUse: [
      { heading: "Add your screenshots", text: "Two or more of the same width, in scroll order. Up to 12 at once." },
      { heading: "Check the estimate", text: "The message reports the overlap it found at each join, in pixels." },
      { heading: "Override it if needed", text: "Type a row count and apply it to every join when a sticky header confused the detector." },
      { heading: "Export the PNG", text: "Download the stitched image at 1× or 2×. The 2× export is useful for text-heavy pages." },
    ],
    useCases: [
      { title: "Long web pages", text: "Capture a page in three screenshots and stitch it into one review image." },
      { title: "Chat transcripts", text: "Join scrolling chat captures into a single readable strip." },
      { title: "Bug reports", text: "Show a whole multi-screen flow in one image instead of ten attachments." },
    ],
    faq: [
      { q: "How does it detect the overlap?", a: "Each row gets a 32-bit hash from sampled pixel values. From the bottom up, it looks for the largest number of rows where the top image's tail matches the next image's head within the tolerance." },
      { q: "My join came out wrong — what do I do?", a: "Use the manual overlap field. Sticky navigation bars, fixed footers and animated content break the heuristic, and a known row count fixes all of them." },
      { q: "Can I stitch screenshots of different widths?", a: "No. They are skipped with a message. Resize them to a common width first." },
      { q: "Is there a size limit?", a: "The result must stay under 16000 px tall, the browser canvas ceiling. The tool refuses the stitch rather than producing a blank image." },
      { q: "Is anything uploaded?", a: "No. The stitch happens on a canvas in your browser." },
    ],
    relatedTools: ["image-combiner", "image-redactor", "image-split", "image-crop", "image-beautify-screenshots"],
  },

  "similar-photo-finder": {
    title: "Similar Photo Finder",
    desc: "Group near-duplicate photos by perceptual hash, fully offline.",
    icon: "🔍",
    category: CATEGORIES.image,
    seoTitle: "Similar Photo Finder — Free Duplicate Hunt",
    seoDesc: "Group near-duplicate photos by 64-bit perceptual hash, over the files you pick. Nothing is uploaded and nothing is deleted — it all runs in your browser.",
    seoKeywords: [
      "similar photo finder",
      "find duplicate photos free",
      "perceptual hash image compare",
      "near duplicate image detector",
      "photo dedupe tool offline",
      "find repeated images browser",
      "image similarity check free",
      "dhash comparison online",
      "duplicate picture finder",
      "free photo dedupe tool",
      "find same image different size",
      "near duplicate photo grouper",
    ],
    description:
      "<p>Drop a batch of photos and the tool groups the ones that look alike. Each image is reduced to a 64-bit perceptual hash — a small greyscale thumbnail compared row by row — and anything within a Hamming distance of your threshold is grouped together.</p>" +
      "<p>That means a resized or re-compressed copy of the same photo lands in the same group as the original, which byte comparison would never catch. Set the threshold to 0 for identical hashes only and raise it to find looser matches; the default of 8 is a good balance.</p>" +
      "<p>Two honest limits. It only compares the files you chose — there is no index, no cloud, no file system scan. And perceptual hashing is fooled by flat colours and smooth gradients, which all hash alike, and does not survive cropping or rotation. Nothing is deleted: the browser cannot delete your files, and the list is there for you to decide.</p>",
    howToUse: [
      { heading: "Drop up to 200 photos", text: "They are decoded to a small thumbnail and hashed on this device." },
      { heading: "Set the threshold", text: "Hamming distance 0–20. 0 is exact-hash only; 8 is the default; above 12 unrelated photos start grouping." },
      { heading: "Press Analyse", text: "Progress is shown per photo; failures are listed with a reason." },
      { heading: "Review the groups", text: "Each group lists the files with their hashes and sizes so you can decide what to keep." },
    ],
    useCases: [
      { title: "Phone photo dumps", text: "Find the duplicates left behind after several resizes and re-saves." },
      { title: "Design assets", text: "Spot the same icon exported at three different sizes." },
      { title: "Before archiving", text: "Review a folder's repeats without uploading personal photos anywhere." },
    ],
    faq: [
      { q: "What is a perceptual hash?", a: "A 64-bit fingerprint computed by shrinking the image to 9 × 8 greyscale and recording whether each pixel is brighter than its right-hand neighbour. Similar images produce similar bits." },
      { q: "Does it find exact duplicates too?", a: "Usually yes, but its strength is near-duplicates. For byte-identical files use the Find Duplicates tool, which compares content." },
      { q: "Why did two flat-colour images group together?", a: "Because a plain colour or a smooth gradient produces the same hash as any other — there is no detail for the comparison to distinguish. That is a known limitation of perceptual hashing." },
      { q: "Will it work if I cropped or rotated one copy?", a: "No. Cropping shifts every pixel comparison and rotation changes the row order, so the hashes diverge. It is designed for resized or re-compressed copies." },
      { q: "Does anything get deleted?", a: "No. A browser page cannot delete your files. The tool only reports groups; you decide what to remove." },
    ],
    relatedTools: ["find-duplicates", "batch-image", "batch-image-converter", "image-compress", "image-info", "image-resize"],
  },

  "image-to-ascii-art": {
    title: "Image to ASCII Art",
    desc: "Turn a photo into ASCII art you can copy as text.",
    icon: "🔤",
    category: CATEGORIES.generator,
    seoTitle: "Image to ASCII Art — Free ASCII Converter",
    seoDesc: "Turn a photo into ASCII art: choose width, character set and inversion, then copy the text. Runs in your browser — no upload, no sign-up required at all.",
    seoKeywords: [
      "image to ascii art converter",
      "photo to ascii generator",
      "ascii art from picture free",
      "convert image to text art",
      "ascii art maker online",
      "picture to ascii characters",
      "turn photo into ascii",
      "ascii converter browser",
      "free ascii art generator",
      "text art from image online",
      "ascii art no signup",
      "image to ascii copy paste",
    ],
    description:
      "<p>Turn an image into ASCII art: pick a width in characters, choose a character set and whether to invert it, and copy the result as plain text. Three ramps are offered — a 10-level ramp for a classic look, a 70-level ramp for detail, and a block-character ramp for a denser result.</p>" +
      "<p>Each output character is chosen from the pixel's luminance, so the art preserves light and dark rather than colour. There are no ANSI colour codes: the output is plain text that pastes anywhere, which is also why it only lines up in a monospace font.</p>" +
      "<p>The whole conversion happens on a canvas in your browser, downsampled to the character grid you asked for. Very small images are sampled up rather than tiled, and nothing is uploaded.</p>",
    howToUse: [
      { heading: "Drop an image", text: "One photo or graphic. It is sampled to the character grid you choose." },
      { heading: "Set the width", text: "40 to 200 characters. The height follows the aspect ratio, halved for the taller-than-wide character cell." },
      { heading: "Pick a ramp and invert", text: "10 levels, 70 levels or blocks; invert for light art on a dark terminal." },
      { heading: "Copy or download", text: "Take the text to the clipboard or save it as a .txt file." },
    ],
    useCases: [
      { title: "Terminal banners", text: "Make a text-only logo for a README or a CLI splash." },
      { title: "Chat art", text: "Paste a recognisable picture into a text-only channel." },
      { title: "Print art", text: "Save the .txt and set it in a monospace font." },
    ],
    faq: [
      { q: "Is the output in colour?", a: "No. It is a luminance mapping to characters only. Colour ANSI escape codes would not survive copy-paste in most places." },
      { q: "Why does it look slanted in my editor?", a: "The grid only lines up in a monospace font. A proportional font makes each column a different width and the picture warps." },
      { q: "Which character set should I use?", a: "10 levels reads cleanly at small sizes; 70 levels gives more shading but needs a good monospace font; blocks look dense and work well for photos." },
      { q: "Can I convert a whole folder?", a: "No, one image at a time. Convert the ones you need and save each as .txt." },
      { q: "Is my image uploaded?", a: "No. Sampling and mapping run in your browser." },
    ],
    relatedTools: ["ascii-art", "image-to-pixel", "image-resize", "png-to-svg", "image-convert"],
  },

  "aspect-ratio-calculator": {
    title: "Aspect Ratio Calculator",
    desc: "Find a ratio from pixels and calculate the missing side.",
    icon: "📏",
    category: CATEGORIES.image,
    seoTitle: "Aspect Ratio Calculator — Free Online Tool",
    seoDesc: "Find the simplest aspect ratio from a pixel size, or solve for the missing side from a chosen ratio. Runs in your browser — no upload, no sign-up needed.",
    seoKeywords: [
      "aspect ratio calculator",
      "pixel ratio calculator free",
      "16:9 ratio calculator",
      "image aspect ratio finder",
      "screen resolution ratio tool",
      "calculate width from aspect ratio",
      "4:3 aspect ratio calculator",
      "simplify ratio to 16:9",
      "video aspect ratio calculator",
      "free aspect ratio tool",
      "aspect ratio converter online",
      "missing dimension from ratio",
    ],
    description:
      "<p>Two jobs in one small tool. Enter a width and a height to get the simplest whole-number ratio — 1920 × 1080 becomes 16 : 9 — plus the decimal ratio, the nearest common standard, the orientation and the megapixel count. Or enter one dimension and pick a ratio to solve for the other.</p>" +
      "<p>The simplification divides both numbers by their greatest common divisor, so the answer is always the smallest whole-number form rather than a rounded guess. If you want a 4 : 3 crop at 1200 px wide, that is one field and one dropdown.</p>" +
      "<p>It works on pixel aspect ratio only: non-square pixels and anamorphic video are not modelled, and no unit conversion happens. Everything is arithmetic in your browser and nothing is uploaded.</p>",
    howToUse: [
      { heading: "Enter both dimensions", text: "Width and height in pixels to read the ratio." },
      { heading: "Or leave one empty", text: "Pick a ratio from the dropdown and the missing side is solved for you." },
      { heading: "Check the nearest standard", text: "The tool names the closest common ratio and how far off it is." },
      { heading: "Read the extras", text: "Orientation, megapixels and the 2× resolution are shown alongside." },
    ],
    useCases: [
      { title: "Resizing for a platform", text: "Work out the height that matches a 16 : 9 slot at a given width." },
      { title: "Checking a screenshot", text: "Confirm what ratio a screenshot actually is before cropping." },
      { title: "Design specs", text: "Get the simplest ratio form for a spec document." },
    ],
    faq: [
      { q: "How is the ratio simplified?", a: "Both numbers are divided by their greatest common divisor, so 1920 × 1080 reduces to 16 : 9 and stays a whole-number pair." },
      { q: "Does it handle non-square pixels?", a: "No. Pixel aspect ratio (PAR) and anamorphic video are out of scope — the numbers are treated as square pixels." },
      { q: "Can I enter decimal dimensions?", a: "Not for the ratio calculation — pixel dimensions must be whole numbers. The solved side can be fractional, and both the exact and rounded values are shown." },
      { q: "What is the nearest common ratio based on?", a: "It compares the decimal ratio against 16:9, 16:10, 4:3, 3:2, 1:1, 21:9, 9:16 and 2:3 and reports the closest with its difference." },
      { q: "Is anything uploaded?", a: "No. The calculation is a few lines of arithmetic in your browser." },
    ],
    relatedTools: ["image-resize", "image-crop", "image-info", "image-convert", "unit-converter", "percentage-calculator"],
  },

  // ==================== InBrowser B4 web/text (2026-12) ====================
  "base16-decoder": {
    title: "Base16 Decoder",
    desc: "Decode hex text into bytes and readable UTF-8 text.",
    icon: "🔓",
    category: CATEGORIES.converter,
    seoTitle: "Base16 Decoder — Free Online Hex Tool",
    seoDesc: "Decode hex text into bytes with a grouped-hex view, UTF-8 preview and a .bin download. Runs in your browser — no upload, no sign-up required, no server.",
    seoKeywords: ["base16 decoder online", "hex to text converter", "hex to bytes tool", "decode hex free", "hex string decoder", "hex to utf8 converter", "online hex viewer", "no upload hex decoder", "hex dump tool browser", "convert hex to binary free", "hex decoder no signup", "local hex decode"],
    description:
      "<p>Paste hexadecimal text and see the bytes behind it. The tool shows the decoded byte count, a grouped hex dump, a strict UTF-8 preview and a download button for the raw bytes.</p>" +
      "<p>Invalid characters and an odd number of digits are reported as errors rather than silently dropped — dropping a leading zero changes every byte that follows, so guessing here would be dangerous. Whitespace, colons and a single leading <code>0x</code> are tolerated because those are normal ways to paste hex.</p>" +
      "<p>When the bytes are not valid UTF-8 the preview shows the usual replacement characters and says so; the raw bytes are still exact and the .bin download keeps them unchanged. Everything runs in your browser: nothing is uploaded, and there is no account.</p>",
    howToUse: [
      { heading: "Paste the hex", text: "Space, colon and a leading 0x are fine. An even number of hex digits is required." },
      { heading: "Read the byte count", text: "The first row says how many bytes the hex represents." },
      { heading: "Check the UTF-8 preview", text: "If the text is not valid UTF-8 the tool says so; the bytes themselves are unchanged." },
      { heading: "Download the bytes", text: "Use Download .bin to save the raw decoded data." },
    ],
    useCases: [
      { title: "Debugging payloads", text: "Read a hex dump from a log without opening a binary editor." },
      { title: "Checking encodings", text: "See whether a byte sequence really is UTF-8 text." },
      { title: "Extracting raw bytes", text: "Turn hex from a protocol trace into a file you can inspect." },
    ],
    faq: [
      { q: "Why was odd-length hex rejected?", a: "Because one hex digit is half a byte. The missing digit could be at the front or the back, and guessing would change every byte. Add the leading zero yourself." },
      { q: "What happens to invalid UTF-8?", a: "The preview shows U+FFFD replacement characters and the report says the bytes are not valid UTF-8. The raw bytes and the .bin download stay exact." },
      { q: "Can I paste a hex dump with addresses?", a: "Not directly — strip the address column and ASCII gutter first. The decoder accepts hex digits, whitespace, colons and one leading 0x only." },
      { q: "Is my data uploaded?", a: "No. Decoding happens in your browser with no network request." },
      { q: "Does it handle base64 too?", a: "No, this is hex only. The related Base85 and Base64 tools cover the other encodings." },
    ],
    relatedTools: ["base16-encoder", "base85-decoder", "text-to-binary-converter", "base64", "byte-converter", "text-encoding-converter"],
  },

  "base16-encoder": {
    title: "Base16 Encoder",
    desc: "Encode text or bytes as lowercase hex in your browser.",
    icon: "🔐",
    category: CATEGORIES.converter,
    seoTitle: "Base16 Encoder — Free Online Hex Tool",
    seoDesc: "Encode UTF-8 text as hex with uppercase, byte separators and per-line wrapping options. Runs in your browser — no upload, no sign-up required, no server call.",
    seoKeywords: ["base16 encoder online", "text to hex converter", "string to hex free", "utf8 to hex tool", "hex encoding browser", "encode text to hex online", "hex formatter with separators", "free text to hex", "no upload hex encoder", "hex byte converter", "convert string hex free", "local hex encoder"],
    description:
      "<p>Type text and get always-correct lowercase hex from its UTF-8 bytes. Switch to uppercase if a protocol expects it, add a separator between bytes, and wrap the output at a chosen number of bytes per line.</p>" +
      "<p>The input is explicitly UTF-8, which is what makes the result deterministic: the same characters always produce the same bytes. For a file with a different or unknown encoding, use a dedicated byte tool first rather than hoping this one guesses correctly.</p>" +
      "<p>A byte count is printed under the result so you can check the conversion at a glance. Everything happens in your browser — no upload, no account, no server-side encoding.</p>",
    howToUse: [
      { heading: "Type or paste text", text: "Any Unicode text; it is encoded as UTF-8 first." },
      { heading: "Choose formatting", text: "Uppercase A–F, an optional byte separator, and bytes per line." },
      { heading: "Read the byte count", text: "The footer says how many UTF-8 bytes the text produced." },
      { heading: "Copy or download", text: "Take the hex with the Copy button or save it as a .hex file." },
    ],
    useCases: [
      { title: "Protocol debugging", text: "Produce the exact hex a string will send over the wire." },
      { title: "Test fixtures", text: "Paste a hex literal into a unit test with the right separators." },
      { title: "Teaching encoding", text: "Watch a separator change the readability without changing the bytes." },
    ],
    faq: [
      { q: "Which encoding is used?", a: "UTF-8, always. Each character can become one to four bytes, which is why the byte count can be larger than the character count." },
      { q: "Can I encode a file?", a: "This text tool only encodes what you type. For files, use a file-to-hex tool from the related list — this page does not accept uploads." },
      { q: "Does the separator change the bytes?", a: "No. Separators and line wrapping are display formatting; the underlying hex digits are unchanged." },
      { q: "Is my text uploaded?", a: "No. Encoding happens in your browser with no network request." },
      { q: "Why lowercase by default?", a: "It is the common convention in hex dumps and avoids confusion with the letter O. The uppercase switch is there when a protocol wants it." },
    ],
    relatedTools: ["base16-decoder", "base85-encoder", "text-to-binary-converter", "base64", "byte-converter"],
  },

  "base85-decoder": {
    title: "Base85 Decoder",
    desc: "Decode Ascii85 text back into bytes or UTF-8 text.",
    icon: "🔎",
    category: CATEGORIES.converter,
    seoTitle: "Base85 Decoder — Free Online Ascii85",
    seoDesc: "Decode Adobe Ascii85 text into bytes with a UTF-8 preview, a hex view and a .bin download. Runs in your browser — no upload, no sign-up required required.",
    seoKeywords: ["ascii85 decoder online", "base85 decode free", "adobe ascii85 decoder", "as85 to text", "base85 to bytes", "decode ascii85 browser", "ascii85 converter no upload", "pdf ascii85 decode", "base85 string decoder", "free ascii85 tool", "ascii85 hex view", "local base85 decode"],
    description:
      "<p>Decode Adobe Ascii85 (the format used inside PDF streams) into raw bytes. The result shows the byte count, a hex view, a UTF-8 preview and a .bin download.</p>" +
      "<p>The <code>&lt;~ … ~&gt;</code> framing is optional and whitespace is ignored, which is what makes pasting a wrapped PDF stream practical. The <code>z</code> shortcut for four zero bytes is handled. Characters outside Adobe&apos;s 33–117 code range are rejected with their position instead of being quietly mapped.</p>" +
      "<p>This is Adobe Ascii85 only. Z85, RFC 1924 and the b85 variant use different alphabets and are not supported — the tool says so when it sees one, rather than returning plausible-looking garbage. Everything runs in your browser with nothing uploaded.</p>",
    howToUse: [
      { heading: "Paste the Ascii85", text: "With or without <~ … ~> framing. Wrapped lines are fine." },
      { heading: "Read the byte count", text: "The first line of the result says how many bytes were decoded." },
      { heading: "Check the hex and text", text: "The hex view is exact; the UTF-8 preview may be lossy for binary data." },
      { heading: "Download the bytes", text: "Save the raw output as a .bin file." },
    ],
    useCases: [
      { title: "PDF streams", text: "Inspect an ASCII85Decode stream from a PDF without external tools." },
      { title: "Legacy encodings", text: "Decode an old email or embedded payload that uses Ascii85." },
      { title: "Checking variants", text: "Find out whether a string is Adobe Ascii85 or a different b85 flavour." },
    ],
    faq: [
      { q: "Which Ascii85 variant is supported?", a: "Adobe Ascii85 only, with <~ … ~> framing and the z shortcut. Z85, RFC 1924 and b85 are different alphabets; this tool rejects their characters instead of guessing." },
      { q: "Why is whitespace ignored?", a: "Because PDF streams and email bodies wrap Ascii85 across lines. Ignoring white space is what makes those payloads decodable." },
      { q: "Why did a character get rejected?", a: "Adobe Ascii85 only uses character codes 33 to 117. The report names the offending position so you can check whether you pasted a different variant." },
      { q: "Is my data uploaded?", a: "No. All decoding happens in your browser." },
      { q: "Can I decode a whole PDF?", a: "No, this decodes an Ascii85 string. Extract the stream first, then paste it here." },
    ],
    relatedTools: ["base85-encoder", "base16-decoder", "text-to-binary-converter", "base64", "radix-converter"],
  },

  "base85-encoder": {
    title: "Base85 Encoder",
    desc: "Encode text or bytes as Adobe Ascii85 in your browser.",
    icon: "🔏",
    category: CATEGORIES.converter,
    seoTitle: "Base85 Encoder — Free Online Ascii85",
    seoDesc: "Encode UTF-8 text as Adobe Ascii85 with <~ … ~> framing, the z shortcut and optional 72-column wrapping. Runs in your browser — no upload, no sign-up.",
    seoKeywords: ["ascii85 encoder online", "base85 encode free", "text to ascii85", "adobe ascii85 generator", "encode to base85 browser", "ascii85 string maker", "free ascii85 encoder", "pdf ascii85 encode", "base85 with framing", "no upload base85 encoder", "ascii85 wrap 72", "local ascii85 tool"],
    description:
      "<p>Encode UTF-8 text as Adobe Ascii85 — the compact textual encoding used in PDF streams. Output is framed with <code>&lt;~ … ~&gt;</code> by default, and four zero bytes become the single character <code>z</code>.</p>" +
      "<p>You can wrap the body at 72 characters for readability. The decoder ignores whitespace, so wrapping never changes the decoded bytes — it only makes a long payload easier to paste into a document or a source file.</p>" +
      "<p>The encoding is done locally in your browser. Nothing is uploaded, no account is needed, and the output is plain text you can copy straight into a PDF or a test fixture.</p>",
    howToUse: [
      { heading: "Type or paste text", text: "It is encoded as UTF-8 first, so byte counts may exceed character counts." },
      { heading: "Choose wrapping", text: "Turn on 72-column wrapping for a long payload." },
      { heading: "Check the output", text: "The body starts with <~ and ends with ~>; z means four zero bytes." },
      { heading: "Copy or download", text: "Copy the Ascii85 text or save it as a .ascii85 file." },
    ],
    useCases: [
      { title: "PDF experiments", text: "Produce an ASCII85Decode stream for a hand-built PDF." },
      { title: "Compact text", text: "Store binary-ish data in a plain-text config without base64's padding." },
      { title: "Round-trip checks", text: "Encode then decode to verify a legacy pipeline." },
    ],
    faq: [
      { q: "What is the z shortcut?", a: "Adobe Ascii85 writes four zero bytes as a single 'z'. It is shorter and is handled by the matching decoder on this site." },
      { q: "Does wrapping change the data?", a: "No. The decoder ignores whitespace, so 72-column wrapping is display formatting only." },
      { q: "Is this Z85?", a: "No. This is Adobe Ascii85 with <~ … ~> framing. Z85, RFC 1924 and b85 use different alphabets." },
      { q: "Is my text uploaded?", a: "No. Encoding happens in your browser with no network request." },
      { q: "Can I encode a file?", a: "This text tool only encodes what you type. It does not accept file uploads." },
    ],
    relatedTools: ["base85-decoder", "base16-encoder", "text-to-binary-converter", "base64", "radix-converter"],
  },

  "basic-auth-decoder": {
    title: "Basic Auth Decoder",
    desc: "Decode an Authorization header into username and password.",
    icon: "🪪",
    category: CATEGORIES.converter,
    seoTitle: "Basic Auth Decoder — Free Online Tool",
    seoDesc: "Decode a Basic Authorization header or bare base64 into username and password, locally. Runs in your browser — no upload, no sign-up, no verification request.",
    seoKeywords: ["basic auth decoder", "decode authorization header", "basic auth base64 decoder", "decode user password header", "http basic auth tool", "base64 credentials decoder", "free basic auth decoder", "no upload auth decoder", "decode basic header online", "basic auth inspector", "authorization header parser", "local credential decode"],
    description:
      "<p>Paste an <code>Authorization: Basic …</code> header or just the base64 part and see the username and password it contains. Both the parsed values and the original encoded string are shown.</p>" +
      "<p>This is a decode, not a verification. Nothing is logged in, no service is contacted and no credential is checked — base64 decoding is reversible by anyone who can read the header. Legitimate UTF-8 credentials are shown as text; non-UTF-8 bytes produce a lossy preview with a clear note, while the original base64 stays exact.</p>" +
      "<p>Everything happens in your browser; the header is never transmitted. If these are real credentials from a log, rotate them — a decoded Basic header is effectively a plaintext password.</p>",
    howToUse: [
      { heading: "Paste the header", text: "Either `Basic <base64>` or the bare base64 value." },
      { heading: "Read the pair", text: "The username and password are shown separately at the first colon." },
      { heading: "Check encoding", text: "A note appears when the credentials are not valid UTF-8." },
      { heading: "Close the tab", text: "Nothing is stored; the decoded values only live in this page." },
    ],
    useCases: [
      { title: "Debugging requests", text: "See what credentials a curl command actually sent." },
      { title: "Log review", text: "Find out whether a leaked header contains a real password." },
      { title: "Legacy integrations", text: "Inspect an old Basic-auth payload without a server round trip." },
    ],
    faq: [
      { q: "Does this verify the credentials?", a: "No. Nothing is sent to any service, and no login happens. This is a base64 decode of a string you already have." },
      { q: "Is Basic auth secure?", a: "Only over HTTPS. Base64 is encoding, not encryption — anyone who sees the header can read the password." },
      { q: "Why did I see replacement characters?", a: "The decoded bytes were not valid UTF-8. The preview is lossy, but the original base64 shown alongside it is exact." },
      { q: "Is my header uploaded?", a: "No. Decoding happens in your browser and nothing is stored." },
      { q: "What if there is no colon?", a: "The decoder reports that the value cannot be split into username and password instead of inventing an empty field." },
    ],
    relatedTools: ["basic-auth-generator", "base64", "jwt", "hmac-generator", "http-status"],
  },

  "basic-auth-generator": {
    title: "Basic Auth Generator",
    desc: "Build an HTTP Basic Authorization header from credentials.",
    icon: "🎫",
    category: CATEGORIES.converter,
    seoTitle: "Basic Auth Generator — Free Online",
    seoDesc: "Build an HTTP Basic Authorization header from a username and password in your browser. Nothing is stored or sent — no upload, no sign-up required, no server.",
    seoKeywords: ["basic auth generator", "create authorization header", "basic auth header builder", "base64 user password", "http basic auth creator", "curl basic auth header", "free basic auth tool", "no upload auth generator", "build basic auth online", "authorization header maker", "basic auth string generator", "local auth header tool"],
    description:
      "<p>Enter a username and password and get the exact <code>Authorization: Basic …</code> header, plus a plain-text summary. The value is computed from UTF-8 bytes with base64 and copied with one click.</p>" +
      "<p>Basic auth encodes credentials rather than encrypting them, so the page says in the result that the header must only be sent over HTTPS. Nothing is stored, logged or transmitted — the credentials exist only in the two input fields on this page.</p>" +
      "<p>It is deliberately a small utility, not a login system: there is no token exchange, no OAuth flow and no server-side secret. Use it to build a header for a request you are already authorized to make.</p>",
    howToUse: [
      { heading: "Enter the username", text: "Any text; it is encoded as UTF-8." },
      { heading: "Enter the password", text: "Shown as a password field in the tool." },
      { heading: "Generate", text: "Press the button to build the Basic header." },
      { heading: "Copy it", text: "Use Copy and paste it into your HTTP client — over HTTPS." },
    ],
    useCases: [
      { title: "curl commands", text: "Build the header for a local or internal API call." },
      { title: "Testing", text: "Produce a fixed header for a test fixture." },
      { title: "Learning HTTP", text: "See how a username and password become a base64 header." },
    ],
    faq: [
      { q: "Is this encryption?", a: "No. Base64 is reversible encoding. Basic credentials must only travel over HTTPS, and even then a header in a log is still a plaintext password." },
      { q: "Are my credentials stored?", a: "No. They live in the form fields on this page and are not written to disk, a server or localStorage." },
      { q: "Can I build a Bearer token here?", a: "No. This is Basic auth only. Bearer tokens are not derivable from a username and password." },
      { q: "Does it support non-ASCII?", a: "Yes. Both fields are encoded as UTF-8 first, which is the modern convention; some very old servers expect a different legacy encoding." },
      { q: "Is anything uploaded?", a: "No. The entire computation is in your browser." },
    ],
    relatedTools: ["basic-auth-decoder", "base64", "jwt", "password-generator", "http-status"],
  },

  "cookie-parser": {
    title: "Cookie Parser",
    desc: "Parse Cookie and Set-Cookie headers into readable JSON.",
    icon: "🍪",
    category: CATEGORIES.dev,
    seoTitle: "Cookie Parser — Free Online Header Tool",
    seoDesc: "Parse Cookie and Set-Cookie headers into a readable name/value list with attributes. Runs in your browser — no upload, no sign-up required, no storage at all.",
    seoKeywords: ["cookie parser online", "parse set-cookie header", "cookie header decoder", "http cookie inspector", "cookie attribute viewer", "free cookie parser", "no upload cookie tool", "set-cookie attributes", "decode cookie header", "cookie name value tool", "browser cookie parser online", "local cookie inspector"],
    description:
      "<p>Paste a <code>Cookie</code> or <code>Set-Cookie</code> header and read the name/value pairs in a structured list. For Set-Cookie, attributes such as Expires, Max-Age, Domain, Path, Secure, HttpOnly and SameSite are shown separately.</p>" +
      "<p>The parser handles the common quoting and attribute syntax and says when a header has no name/value pair at all. It is a text parser: it does not send the header anywhere, does not store cookies and does not check whether a domain or expiry is semantically valid.</p>" +
      "<p>Treat anything you paste as a secret. Cookie values are session credentials; use a dummy header when you are just learning the format. Everything runs in your browser with nothing uploaded.</p>",
    howToUse: [
      { heading: "Paste the header", text: "A Cookie: or Set-Cookie: line, with or without the prefix." },
      { heading: "Read the list", text: "Each cookie gets its name and decoded value." },
      { heading: "Check attributes", text: "Set-Cookie attributes are listed with their values." },
      { heading: "Close the tab", text: "Nothing is saved — the parsed data lives only in this page." },
    ],
    useCases: [
      { title: "Debugging", text: "See exactly which cookies a request contains." },
      { title: "Header review", text: "Check whether Secure and HttpOnly are present on a Set-Cookie." },
      { title: "Teaching", text: "Show the difference between a Cookie and a Set-Cookie header." },
    ],
    faq: [
      { q: "Is my cookie sent anywhere?", a: "No. The header is parsed in your browser and nothing is stored or transmitted. Treat the value as compromised anyway if it was live." },
      { q: "Does it validate the attributes?", a: "No. It reports what the text says. Whether a domain, path or expiry is correct for the current site needs a real browser and a real request." },
      { q: "Does it handle quoted values?", a: "Simple surrounding quotes are removed. Escaped characters inside a quoted value are not fully unescaped — use a dedicated parser if you need that." },
      { q: "Can I parse multiple Set-Cookie headers?", a: "Paste them one at a time. Multiple header lines are normally separate headers, not one string." },
      { q: "Does it write cookies to this browser?", a: "No. This page never sets document.cookie." },
    ],
    relatedTools: ["hreflang-checker", "url-tracking-cleaner", "http-status", "curl-to-code", "user-agent"],
  },

  "url-tracking-cleaner": {
    title: "URL Tracking Cleaner",
    desc: "Remove UTM and click-tracking parameters from links in bulk.",
    icon: "🧹",
    category: CATEGORIES.dev,
    seoTitle: "URL Tracking Cleaner — Free Online",
    seoDesc: "Strip UTM, gclid, fbclid and other tracking parameters from pasted URL lists in bulk. Runs in your browser — no upload, no sign-up required, no HTTP request.",
    seoKeywords: ["url tracking remover", "remove utm parameters", "clean url online free", "strip tracking from links", "bulk utm cleaner", "remove fbclid gclid", "url cleaner browser", "no upload url cleaner", "tracking parameter remover", "bulk link cleanup", "strip url parameters", "free url sanitizer"],
    description:
      "<p>Paste a list of URLs and get the same links back with known tracking parameters removed. UTM fields, gclid, fbclid, msclkid, igshid, ref and a fixed set of newsletter identifiers are stripped, while every other query parameter is preserved in order.</p>" +
      "<p>The report says which parameters were removed across the whole list, so a spreadsheet of links can be cleaned in one pass. You can add your own parameter names; matching is case-insensitive.</p>" +
      "<p>The fixed table is a local snapshot, not a live registry of every tracker, and the tool does not resolve short links or follow redirects — a shortened URL can hide parameters that a plain string rewrite will never see. Nothing is fetched or uploaded.</p>",
    howToUse: [
      { heading: "Paste URLs", text: "One per line. Absolute and relative URLs are both handled." },
      { heading: "Add custom names", text: "Optional comma-separated parameter names for your own trackers." },
      { heading: "Clean", text: "The cleaned list and the removed-parameter summary appear on the right." },
      { heading: "Copy", text: "Take the cleaned links back to your document or spreadsheet." },
    ],
    useCases: [
      { title: "Sharing links", text: "Post a clean URL without passing your campaign identity along." },
      { title: "Documentation", text: "Remove noisy tracking from links in a README." },
      { title: "Auditing", text: "See which trackers a set of copied links carries." },
    ],
    faq: [
      { q: "Which parameters are removed?", a: "A fixed list of UTM fields plus gclid, gclsrc, dclid, fbclid, msclkid, igshid, ref, ref_src, the Mailchimp and Vero ids, GA/Gl ids and a few click ids. Add your own names in the extra field." },
      { q: "Does it follow redirects or expand short links?", a: "No. There is no network request at all. A short URL can hide tracking parameters that this tool cannot see." },
      { q: "Are other query parameters kept?", a: "Yes, in their original order. Only names matching the fixed list or your additions are deleted." },
      { q: "Is my URL uploaded?", a: "No. The rewriting is entirely local." },
      { q: "Can it clean a URL with no scheme?", a: "Yes — relative paths are rewritten back to relative paths rather than gaining a made-up host." },
    ],
    relatedTools: ["utm-link-builder", "cookie-parser", "sitemap-xml-generator", "meta-tags-generator", "url-encode"],
  },

  "robots-txt-generator": {
    title: "robots.txt Generator",
    desc: "Build a robots.txt file with user-agent rules and sitemaps.",
    icon: "🤖",
    category: CATEGORIES.dev,
    seoTitle: "robots.txt Generator — Free Online",
    seoDesc: "Build a robots.txt from user-agents, allow and disallow paths, crawl-delay and sitemap URLs. Runs in your browser — no upload, no crawl, no sign-up required.",
    seoKeywords: ["robots txt generator", "create robots.txt online", "robots file builder", "disallow rule generator", "crawl delay tool", "sitemap directive builder", "free robots txt maker", "no upload robots generator", "user agent rules tool", "robots.txt creator", "seo robots generator", "local robots file"],
    description:
      "<p>Fill in user-agents, disallow and allow paths, an optional crawl-delay and one or more sitemap URLs, and get a ready-to-download robots.txt. Rules are written in standard grouped order, with each group&apos;s directives kept together.</p>" +
      "<p>The generator does not crawl your site, check that the paths exist, or confirm that any crawler actually obeys the result — those need a live request and a crawler log. It writes exactly the directives you supply and shows a short note about the standard rule order in the result.</p>" +
      "<p>Everything runs in your browser: the file is assembled from the form fields and downloaded locally, with no upload and no account.</p>",
    howToUse: [
      { heading: "Pick the user-agents", text: "Comma separated. `*` is the default catch-all." },
      { heading: "Add paths", text: "One disallow or allow path per line." },
      { heading: "Set crawl-delay and sitemaps", text: "Both optional; sitemaps get their own Sitemap: lines." },
      { heading: "Download", text: "Save robots.txt and place it at the root of your site." },
    ],
    useCases: [
      { title: "New sites", text: "Create the first robots.txt without memorising the directive order." },
      { title: "Blocking bots", text: "Add a separate group for an agent you want to exclude." },
      { title: "SEO checks", text: "See the sitemap directive alongside the crawl rules." },
    ],
    faq: [
      { q: "Does it crawl my site?", a: "No. There is no network request. The file is built from the form fields only." },
      { q: "Will crawlers obey it?", a: "Well-behaved ones will; the tool cannot verify that. A rule that is syntactically right can still be ignored by a bot that does not care." },
      { q: "Can I add multiple user-agent groups?", a: "This form builds one group. To add a second, generate another file and paste the groups together." },
      { q: "Does robots.txt block indexing?", a: "Not reliably — it controls crawling, not indexing. Use noindex for pages that must not appear in search results." },
      { q: "Is anything uploaded?", a: "No. The file is generated and downloaded in your browser." },
    ],
    relatedTools: ["sitemap-xml-generator", "hreflang-checker", "meta-tags-generator", "json-ld-generator", "sitemap-compare"],
  },

  "sitemap-xml-generator": {
    title: "Sitemap XML Generator",
    desc: "Turn a URL list into sitemap.xml or a sitemap index.",
    icon: "🗂️",
    category: CATEGORIES.dev,
    seoTitle: "Sitemap Generator — Free Online XML",
    seoDesc: "Turn a pasted URL list into a valid sitemap.xml or sitemap index with optional lastmod, changefreq and priority. No upload — runs in your browser, no sign-up.",
    seoKeywords: ["sitemap generator online", "create sitemap xml free", "sitemap index generator", "url list to sitemap", "xml sitemap maker", "free sitemap builder", "no upload sitemap tool", "sitemaps.org limits", "sitemap lastmod generator", "bulk url sitemap", "sitemap xml generator browser", "seo sitemap creator"],
    description:
      "<p>Paste absolute URLs, one per line, and get a valid sitemap.xml. Optionally add a shared lastmod, changefreq and priority, or switch to sitemap-index mode to point at other sitemap files.</p>" +
      "<p>The generator never invents a lastmod: if you leave it empty, no lastmod element is emitted. XML-special characters in URLs are escaped, and the file is capped at the sitemaps.org limits of 50,000 URLs and 50 MB uncompressed, with a readable error instead of a truncated file.</p>" +
      "<p>It does not fetch or verify any URL — reachability is not something a string generator can know. Everything runs in your browser; nothing is uploaded.</p>",
    howToUse: [
      { heading: "Paste the URLs", text: "One absolute URL per line; duplicates are kept as given." },
      { heading: "Set optional hints", text: "lastmod, changefreq and priority are omitted unless you set them." },
      { heading: "Choose the mode", text: "urlset for pages, sitemapindex for a list of sitemap files." },
      { heading: "Download", text: "Save sitemap.xml and place it at your site root." },
    ],
    useCases: [
      { title: "Static sites", text: "Generate a sitemap from a URL list after a build." },
      { title: "Large sites", text: "Build an index pointing at several per-section sitemaps." },
      { title: "Checking limits", text: "Find out when a single sitemap has grown past 50,000 URLs." },
    ],
    faq: [
      { q: "Does it check the URLs?", a: "No. There is no network request. Whether a URL returns 200 is a separate check." },
      { q: "Why is there no lastmod?", a: "Because you did not supply one. The tool never invents a modification date." },
      { q: "What are the limits?", a: "50,000 URLs and 50 MB uncompressed per sitemap, per sitemaps.org. Above either, the tool reports the problem instead of emitting a file search engines may reject." },
      { q: "What is the difference between urlset and index?", a: "A urlset lists pages. A sitemap index points at other sitemap files. Only urlset entries get lastmod, changefreq and priority." },
      { q: "Is my URL list uploaded?", a: "No. The XML is generated in your browser." },
    ],
    relatedTools: ["robots-txt-generator", "sitemap-compare", "hreflang-checker", "meta-tags-generator", "url-tracking-cleaner"],
  },

  "hreflang-checker": {
    title: "Hreflang Checker",
    desc: "Check hreflang tags in pasted HTML or an XML sitemap.",
    icon: "🌐",
    category: CATEGORIES.dev,
    seoTitle: "Hreflang Checker — Free Online Tool",
    seoDesc: "Extract and sanity-check hreflang annotations from pasted HTML or a sitemap, with BCP47 shape checks. No crawling — runs in your browser, no upload, no sign-up.",
    seoKeywords: ["hreflang checker", "check hreflang tags online", "hreflang validator free", "language alternate tag checker", "bcp47 checker", "hreflang sitemap tool", "free hreflang audit", "no upload seo checker", "hreflang link extractor", "x-default checker", "multilingual seo tool", "browser hreflang checker"],
    description:
      "<p>Paste the HTML of one or two pages, or an XML sitemap, and the tool extracts every <code>rel=\"alternate\" hreflang</code> link into a table. It lists the language codes, absolute URLs, duplicates and any shape problems it found.</p>" +
      "<p>Language codes get a lightweight BCP47 structure check, with <code>x-default</code> accepted explicitly. That is not the IANA registry: a well-formed code can still be an unusual or unregistered one.</p>" +
      "<p>The important limit is that nothing is crawled. Reciprocal links — the other page pointing back — can only be compared inside the documents you pasted; a complete hreflang audit needs a real crawler. No URL is fetched and nothing is uploaded.</p>",
    howToUse: [
      { heading: "Paste one or two documents", text: "Page HTML or a sitemap XML; both can be pasted into the same box." },
      { heading: "Read the table", text: "Each hreflang link, its language and whether the URL is absolute." },
      { heading: "Check the warnings", text: "Relative URLs, missing hreflang and malformed codes are reported." },
      { heading: "Fix the source", text: "Add reciprocal links and a self-referencing entry in your own HTML." },
    ],
    useCases: [
      { title: "Multilingual sites", text: "Check that every locale has an alternate link." },
      { title: "Sitemap review", text: "List the hreflang annotations inside an XML sitemap." },
      { title: "Migration QA", text: "Spot relative URLs and malformed language tags before launch." },
    ],
    faq: [
      { q: "Does it follow the URLs?", a: "No. There is no network request. Reciprocal links can only be compared within the text you pasted." },
      { q: "Is the BCP47 check complete?", a: "No. It checks the shape of the tag and accepts x-default; it does not consult the IANA language registry." },
      { q: "Why is an absolute URL required?", a: "Search engines expect absolute hreflang URLs. A relative one is flagged but still listed so you can see it." },
      { q: "Can it verify a self-referencing entry?", a: "Only if the page containing it is among the documents you pasted. A full audit needs a crawl." },
      { q: "Is my HTML uploaded?", a: "No. Extraction happens in your browser." },
    ],
    relatedTools: ["sitemap-xml-generator", "robots-txt-generator", "meta-tags-generator", "json-ld-generator", "cookie-parser"],
  },

  // ==================== InBrowser B4 T17: password / validation (2026-12) ====================
  "argon2-hash-password": {
    title: "Argon2 Hash Password",
    desc: "Hash a password with real Argon2 and review the PHC parameters locally.",
    icon: "🔐",
    category: CATEGORIES.encryption,
    seoTitle: "Argon2 Hash Tool — Free Online Info",
    seoDesc: "Hash a password with real Argon2id in your browser and get a PHC string plus a parameter review. Runs locally — no upload, no signup, no server involved.",
    seoKeywords: ["argon2 hash online", "argon2id generator", "phc argon2 string", "password hash browser", "free argon2 tool", "argon2 parameter checker", "no upload password hash", "local argon2 calculator", "argon2id vs pbkdf2", "argon2 m t p settings", "client side hash generator", "private password hashing"],
    description:
      "<p>Enter a password, choose the Argon2 variant and set memory, iterations, parallelism, salt length and output size. The tool returns a standard PHC string, the raw hex digest and a readable review of every parameter.</p>" +
      "<p>The calculation is real. It uses the approved @noble/hashes library, which is downloaded once on the first run and then cached by your browser. Before that first run nothing heavy is loaded, so the rest of the site stays fast. The engine is pure JavaScript: no WebAssembly, no server-side helper and no remote API.</p>" +
      "<p>Weak parameters are called out explicitly — memory below the common 19 MiB baseline, a single iteration, unusual output lengths and argon2d for passwords are all flagged. Argon2id is the normal recommendation for password hashing. Your password and salt never leave this tab; copy the PHC string to store it wherever you need it, because this page keeps nothing.</p>",
    howToUse: [
      { heading: "Enter a password", text: "It is masked while typing and never leaves the browser." },
      { heading: "Set the parameters", text: "Use argon2id unless you know why you need another variant." },
      { heading: "Choose a salt", text: "Type one of at least eight characters or generate a random one." },
      { heading: "Hash and copy", text: "Press the button; the first run loads the hashing library once." },
    ],
    useCases: [
      { title: "Learning PHC format", text: "See how algorithm, parameters, salt and digest fit in one line." },
      { title: "Comparing settings", text: "Watch the digest change when memory or iterations change." },
      { title: "Private experiments", text: "Try password hashing without sending a secret to a public API." },
    ],
    faq: [
      { q: "Is the hash real or just a preview?", a: "Real. Argon2 is computed in this tab by the lazily loaded @noble/hashes library. A parameter-only inspector would not be honest enough for a tool called Argon2." },
      { q: "Why does the first run take longer?", a: "The library is fetched on first use and cached afterwards. Nothing is loaded until you press the button." },
      { q: "What should I store?", a: "Store the whole PHC string, not just the hex digest. It carries the variant, version, parameters and salt needed to verify later." },
      { q: "Are my parameters safe?", a: "The review flags common weak choices but cannot judge your threat model. Use argon2id, at least 19 MiB of memory and a unique salt." },
      { q: "Is my password uploaded?", a: "No. There is no network request for the password or salt; the only download is the hashing library itself." },
    ],
    relatedTools: ["argon2-hash-password-verifier", "pbkdf2-key-derivation", "scrypt-key-derivation", "bcrypt", "password-strength"],
  },

  "argon2-hash-password-verifier": {
    title: "Argon2 Hash Verifier",
    desc: "Check a password against an Argon2 PHC string in your own browser.",
    icon: "✅",
    category: CATEGORIES.encryption,
    seoTitle: "Argon2 Verifier — Free Online Check",
    seoDesc: "Verify a password against an Argon2 PHC string by re-deriving the hash in your browser. No upload, no signup and no server — the check happens in this tab.",
    seoKeywords: ["argon2 verifier online", "verify argon2 hash", "phc string checker", "password hash verifier", "check argon2id password", "free argon2 check", "client side hash verify", "no upload password check", "phc parser tool", "argon2 compare hash", "local password verification", "argon2 hash match"],
    description:
      "<p>Paste a PHC Argon2 string and the password you want to check. The tool parses all five segments, explains the embedded parameters, then re-derives the hash with those exact settings and compares the result to the stored digest.</p>" +
      "<p>A match means only one thing: this password produces this hash under these parameters. It does not tell you where the hash came from, whether the account is yours, or whether the stored value was produced by a trustworthy system. Verification is a local calculation, not an authentication decision.</p>" +
      "<p>The Argon2 engine is the approved @noble/hashes library, loaded on the first verification and cached afterwards. Malformed PHC strings, unsupported variants and weak parameters produce readable messages rather than a blank panel. Nothing is uploaded, logged or stored: close the tab and the password is gone.</p>",
    howToUse: [
      { heading: "Paste the PHC string", text: "It should start with $argon2id$, $argon2i$ or $argon2d$." },
      { heading: "Enter the password", text: "The candidate password is masked while you type." },
      { heading: "Read the parameter review", text: "Memory, iterations, parallelism and salt length are shown." },
      { heading: "Verify", text: "The tool re-derives the hash and reports MATCH or NO MATCH." },
    ],
    useCases: [
      { title: "Checking exports", text: "Confirm a password matches a hash you exported yourself." },
      { title: "Debugging PHC strings", text: "Find a malformed segment before importing a hash elsewhere." },
      { title: "Teaching verification", text: "Show that verification is a fresh derivation, not a stored plaintext." },
    ],
    faq: [
      { q: "Does a match prove the account is mine?", a: "No. It only proves that the password derives the pasted hash. Ownership and authorisation are separate questions this page cannot answer." },
      { q: "Can it read bcrypt or PBKDF2 hashes?", a: "No. This page parses the Argon2 PHC format only. An unsupported prefix is reported as an error." },
      { q: "Why does the first verification take longer?", a: "The hashing library is downloaded on first use and cached by the browser. The password is never part of that request." },
      { q: "What if the parameters are weak?", a: "They are flagged in the review, but verification still uses them exactly as stored — changing them would change the hash." },
      { q: "Is the password stored?", a: "No. There is no localStorage, no logging and no server. The value lives only in the input until you clear it." },
    ],
    relatedTools: ["argon2-hash-password", "pbkdf2-key-derivation", "scrypt-key-derivation", "bcrypt", "password-strength"],
  },

  "pbkdf2-key-derivation": {
    title: "PBKDF2 Key Derivation",
    desc: "Derive a key with WebCrypto PBKDF2 using your own salt.",
    icon: "🧬",
    category: CATEGORIES.encryption,
    seoTitle: "PBKDF2 Generator — Free Online Tool",
    seoDesc: "Derive a PBKDF2 key with WebCrypto from your password, salt and iteration count. Runs in your browser — no upload, no signup, no server stores your secret.",
    seoKeywords: ["pbkdf2 generator online", "derive key from password", "webcrypto pbkdf2 tool", "pbkdf2 sha256 calculator", "free key derivation", "pbkdf2 salt iterations", "browser pbkdf2 converter", "no upload key derivation", "password to key tool", "pbkdf2 hex base64", "local kdf calculator", "pbkdf2 phc string"],
    description:
      "<p>Derive a cryptographic key from a password and salt with the browser's native PBKDF2 implementation. Choose SHA-1, SHA-256, SHA-384 or SHA-512, set an iteration count and an output length, and read the key as hex or base64 plus a PHC-like string.</p>" +
      "<p>The calculation uses <code>crypto.subtle.pbkdf2</code>, so the page must be opened over HTTPS or on localhost. Iterations are capped at 600,000 and the tool requires at least 10,000: a low count makes brute-force attacks much cheaper, while an unbounded count can freeze the tab.</p>" +
      "<p>PBKDF2 is widely supported and approved for key derivation, but it is not Argon2 or scrypt. Its low memory use makes it easier to attack with GPUs and ASICs, so a high iteration count and a unique random salt matter. The random-salt button generates 16 bytes locally. Nothing is uploaded, saved or sent to a server.</p>",
    howToUse: [
      { heading: "Enter a password", text: "The field is masked and is never transmitted." },
      { heading: "Add a salt", text: "Type one or press Random salt for 16 fresh bytes." },
      { heading: "Set iterations and hash", text: "100,000+ iterations with SHA-256 is a common baseline." },
      { heading: "Derive", text: "Press the button to see hex, base64 and a PHC-like line." },
    ],
    useCases: [
      { title: "Deriving a key", text: "Turn a passphrase into key bytes for a local encryption experiment." },
      { title: "Comparing vectors", text: "Check an implementation against a known PBKDF2 test vector." },
      { title: "Understanding salts", text: "See how a different salt changes the derived key completely." },
    ],
    faq: [
      { q: "Why do I need HTTPS?", a: "WebCrypto's subtle API is only available in a secure context. Open this page over HTTPS or on localhost, or the tool will explain that it cannot run." },
      { q: "Is PBKDF2 as strong as Argon2?", a: "No. PBKDF2 uses very little memory, so specialised hardware can test many guesses in parallel. Use a high iteration count, or choose Argon2 where it is supported." },
      { q: "Why is there an iteration cap?", a: "A browser tab is single-threaded for this work. Very large counts would hang the page, so the tool stops at 600,000." },
      { q: "Can I recover a forgotten password?", a: "No. Derivation is one-way. This tool cannot reverse a key or guess what you typed." },
      { q: "Is my password uploaded?", a: "No. Derivation happens in this tab with the native WebCrypto API." },
    ],
    relatedTools: ["argon2-hash-password", "scrypt-key-derivation", "sri-hash-generator", "bcrypt", "hmac-generator"],
  },

  "scrypt-key-derivation": {
    title: "scrypt Key Derivation",
    desc: "Derive a scrypt key with a live memory-hardness estimate.",
    icon: "🧂",
    category: CATEGORIES.encryption,
    seoTitle: "scrypt Key Tool — Free Online Info",
    seoDesc: "Derive a scrypt key locally with memory-hard parameters and a live memory estimate. Runs in your browser — no upload, no signup, no server, no stored secret.",
    seoKeywords: ["scrypt key derivation", "scrypt calculator online", "memory hard kdf tool", "scrypt n r p calculator", "free scrypt generator", "browser scrypt tool", "scrypt password to key", "no upload kdf", "scrypt memory estimate", "scrypt hex base64", "client side scrypt", "scrypt parameters explained"],
    description:
      "<p>Derive a key with scrypt, the memory-hard KDF, directly in your browser. Set N, r, p, a salt and an output length; the tool shows the derived bytes and the classic <code>128 × N × r</code> memory estimate so you can see the cost before committing to large parameters.</p>" +
      "<p>The computation is real and uses the approved @noble/hashes scrypt module, loaded lazily on the first run and cached afterwards. N must be a power of two, and very large values are rejected when the estimated memory passes a 1 GiB ceiling. The tool also flags N below the common 16,384 baseline and salts shorter than eight bytes.</p>" +
      "<p>scrypt is deliberately expensive in both CPU and memory, which makes hardware attacks harder than against plain PBKDF2. That also means a typo in N can make a browser tab unusable, so the parameter review is shown with the result. Passwords and salts stay in the tab; nothing is uploaded or stored.</p>",
    howToUse: [
      { heading: "Enter a password", text: "It is masked and never leaves the browser." },
      { heading: "Set N, r and p", text: "N must be a power of two; try 16384, 8, 1 first." },
      { heading: "Add a salt", text: "Type one or generate 16 random bytes locally." },
      { heading: "Derive", text: "The first run loads the scrypt module once, then caches it." },
    ],
    useCases: [
      { title: "Memory-hard KDF", text: "Derive a key with a cost that is harder to parallelise." },
      { title: "Parameter study", text: "See the memory estimate change with N and r." },
      { title: "Vector testing", text: "Compare derived bytes against a known scrypt test vector." },
    ],
    faq: [
      { q: "Why must N be a power of two?", a: "The scrypt algorithm requires it. A value like 10,000 is rejected instead of silently rounded, because rounding would change the derived key." },
      { q: "How much memory will it use?", a: "Roughly 128 × N × r bytes. The tool shows that estimate with every result and refuses calculations above 1 GiB." },
      { q: "Is the derivation real?", a: "Yes. The approved @noble/hashes scrypt implementation runs in this tab. It is loaded on first use, not on page load." },
      { q: "Can I use this offline?", a: "After the first load the browser cache normally covers it. The page itself never calls a server with your password." },
      { q: "Is a correct hash enough to store passwords?", a: "A KDF result is only one part of a password scheme. This tool derives bytes; it does not manage accounts, salts storage or rotation for you." },
    ],
    relatedTools: ["argon2-hash-password", "pbkdf2-key-derivation", "sri-hash-generator", "bcrypt"],
  },

  "sri-hash-generator": {
    title: "SRI Hash Generator",
    desc: "Compute SHA SRI hashes for a local file or pasted text.",
    icon: "🔏",
    category: CATEGORIES.encryption,
    seoTitle: "SRI Hash Generator — Free Online",
    seoDesc: "Generate SHA-256, SHA-384 and SHA-512 SRI hashes for a local file or pasted text. Runs in your browser — no upload, no signup, no server, no URL fetching.",
    seoKeywords: ["sri hash generator", "subresource integrity calculator", "sha384 integrity tool", "sri script tag generator", "free sri generator online", "compute integrity hash", "local file sri hash", "no upload hash tool", "sha256 sha512 sri", "cdn integrity hash", "browser sri calculator", "integrity attribute maker"],
    description:
      "<p>Generate Subresource Integrity hashes for a file you already have or for text you paste. The tool computes SHA-256, SHA-384 and SHA-512 locally and gives you ready-to-paste <code>integrity</code> values plus script and link tag examples.</p>" +
      "<p>There is deliberately no URL field. SRI covers the exact bytes a browser receives, and a remote file can change or be served differently behind a CDN. Download the resource yourself, hash that copy, and keep it in sync with what you publish. The page makes no network request for the resource.</p>" +
      "<p>Digests use the native WebCrypto <code>crypto.subtle.digest</code> API, so the page needs HTTPS or localhost. Files are read with <code>File.arrayBuffer()</code> and never uploaded; the maximum is 50 MB to keep a tab responsive. Remember that the crossorigin attribute must match how the resource is served, or a correct hash will still fail in the browser.</p>",
    howToUse: [
      { heading: "Choose a local file", text: "Drop a copy of the script or stylesheet you plan to publish." },
      { heading: "Or paste text", text: "Paste the exact content if you do not have a file at hand." },
      { heading: "Read the hashes", text: "SHA-256, SHA-384 and SHA-512 appear as sri- strings." },
      { heading: "Copy a tag", text: "Paste the integrity value and set crossorigin to match the host." },
    ],
    useCases: [
      { title: "CDN scripts", text: "Pin a third-party script to the bytes you reviewed." },
      { title: "Deployment checks", text: "Compare a published asset with the copy you hashed." },
      { title: "Learning SRI", text: "See how an algorithm prefix and base64 digest form the attribute." },
    ],
    faq: [
      { q: "Can I paste a CDN URL?", a: "No, on purpose. This tool never fetches a URL. Download the file, hash that exact copy, and make sure your CDN serves the same bytes." },
      { q: "Why is crossorigin needed?", a: "Without a matching crossorigin policy the browser may omit the CORS headers the integrity check needs, and a correct hash will still fail." },
      { q: "Which algorithm should I use?", a: "SHA-384 is a common choice and is shown with ready-made tags. SHA-256 and SHA-512 are provided for policies that require them." },
      { q: "Does this work for large files?", a: "Files up to 50 MB are accepted. Larger inputs can be pasted only within the same limit; nothing is uploaded either way." },
      { q: "Are my files uploaded?", a: "No. Reading and hashing happen in your browser through WebCrypto." },
    ],
    relatedTools: ["hash", "pbkdf2-key-derivation", "scrypt-key-derivation", "http-status", "meta-tags-generator"],
  },

  "imei-validator": {
    title: "IMEI Validator",
    desc: "Check a 15-digit IMEI with format and Luhn checksum rules.",
    icon: "📱",
    category: CATEGORIES.text,
    seoTitle: "IMEI Validator — Free Checksum Tool",
    seoDesc: "Check IMEI format and Luhn check digits in bulk and export a CSV report. Runs in your browser — no upload, no signup, no server and no device database lookup.",
    seoKeywords: ["imei validator online", "check imei number", "imei luhn check", "free imei checker", "bulk imei validation", "imei format check", "validate imei free", "no upload imei tool", "imei checksum calculator", "15 digit imei validator", "browser imei checker", "imei csv export"],
    description:
      "<p>Paste one IMEI per line and get a CSV report with the normalised value, a valid flag, the supplied check digit, the expected digit and a short reason. Spaces and dashes are removed before checking so pasted values from different sources compare consistently.</p>" +
      "<p>The check has two parts: the value must be exactly 15 digits, and the final digit must satisfy the Luhn mod-10 algorithm over the first 14 digits. All-zero values are flagged separately because they are structurally possible but not real identifiers. An error in one line never stops the rest of the batch.</p>" +
      "<p>This is a structural check only. It does not query a manufacturer, carrier, blacklist or stolen-device registry, and it cannot tell you whether a handset exists or belongs to you. Everything runs in your browser: nothing is uploaded and no external database is contacted.</p>",
    howToUse: [
      { heading: "Paste IMEIs", text: "One per line; spaces and dashes are tolerated." },
      { heading: "Run the check", text: "Each line is validated independently." },
      { heading: "Read the CSV", text: "Compare the supplied and expected Luhn digits." },
      { heading: "Download", text: "Save the report with the Download button." },
    ],
    useCases: [
      { title: "Data cleanup", text: "Find typos in a spreadsheet column of IMEIs." },
      { title: "Form QA", text: "Check that a test dataset uses valid check digits." },
      { title: "Learning Luhn", text: "See the expected digit beside the one you supplied." },
    ],
    faq: [
      { q: "Does this prove a phone is genuine?", a: "No. A correct check digit only means the number is well formed. It says nothing about existence, ownership, blacklist status or authenticity." },
      { q: "Why was my 14-digit value rejected?", a: "A standard IMEI is 15 digits. Some newer devices use a 16-digit IMEISV; this tool checks the 15-digit IMEI format only." },
      { q: "Are spaces and dashes allowed?", a: "Yes, they are stripped before validation. Any other character makes the line invalid." },
      { q: "Do you send the numbers anywhere?", a: "No. The Luhn calculation is done in this tab and no database is queried." },
      { q: "Can it check several at once?", a: "Yes. Put one value on each line; the CSV report has one row per input." },
    ],
    relatedTools: ["isbn-validator", "vin-validator", "prc-id-validator", "email-validator", "json-validator"],
  },

  "isbn-validator": {
    title: "ISBN Validator",
    desc: "Validate ISBN-10 and ISBN-13 check digits and convert them.",
    icon: "📚",
    category: CATEGORIES.text,
    seoTitle: "ISBN Validator — Free Online Check",
    seoDesc: "Validate ISBN-10 and ISBN-13 check digits and convert between them in bulk. Runs in your browser — no upload, no signup, no server and no book database lookup.",
    seoKeywords: ["isbn validator online", "check isbn number", "isbn 10 to 13 converter", "isbn check digit calculator", "free isbn checker", "validate isbn13", "bulk isbn validation", "no upload isbn tool", "isbn 10 x check digit", "isbn converter free", "browser isbn checker", "isbn csv export"],
    description:
      "<p>Validate ISBN-10 and ISBN-13 numbers in bulk and convert between the two formats where a conversion is defined. The CSV report shows the normalised value, its kind, a valid flag, the converted number and the reason for the result.</p>" +
      "<p>ISBN-10 uses a mod-11 check digit where the letter X is a valid final character; ISBN-13 uses a mod-10 check digit over twelve digits. Spaces and hyphens are stripped first. Conversion works from ISBN-10 to a 978-prefixed ISBN-13 and back only for ISBN-13 values that start with 978; other prefixes have no ISBN-10 equivalent.</p>" +
      "<p>A correct check digit means the number is internally consistent, not that the book exists, that the title matches, or that the number was issued for this edition. No ISBN registry or bookstore is contacted. All checks run in your browser and the pasted list is never uploaded.</p>",
    howToUse: [
      { heading: "Paste ISBNs", text: "One per line, with or without spaces and hyphens." },
      { heading: "Run the check", text: "The tool detects ISBN-10 or ISBN-13 automatically." },
      { heading: "Read the conversion", text: "A 978-prefixed ISBN-13 can be converted back to ISBN-10." },
      { heading: "Download the CSV", text: "Keep the report for a spreadsheet or import." },
    ],
    useCases: [
      { title: "Catalogue cleanup", text: "Find typos in a list of book identifiers." },
      { title: "Migration", text: "Convert legacy ISBN-10 values to 978 ISBN-13 form." },
      { title: "Data QA", text: "Check a bibliography export before publishing." },
    ],
    faq: [
      { q: "Why does X appear in an ISBN?", a: "ISBN-10 uses mod 11, so the check digit can be ten, written as X. ISBN-13 uses mod 10 and has only digits." },
      { q: "Can every ISBN-13 become an ISBN-10?", a: "No. Only values beginning with 978 have an ISBN-10 equivalent. The conversion column is empty for other prefixes." },
      { q: "Does a valid ISBN mean the book exists?", a: "No. Checksum validity is a format property. This tool does not query any registry and cannot confirm publication details." },
      { q: "Are hyphens and spaces okay?", a: "Yes. They are removed before validation. Any other character makes the line invalid." },
      { q: "Is my list uploaded?", a: "No. Validation and conversion happen locally in your browser." },
    ],
    relatedTools: ["imei-validator", "vin-validator", "prc-id-validator", "bibliography-converter", "json-validator"],
  },

  "prc-id-validator": {
    title: "PRC ID Validator",
    desc: "Check an 18-digit resident ID format, date and checksum.",
    icon: "🪪",
    category: CATEGORIES.text,
    seoTitle: "PRC ID Validator — Free Format Check",
    seoDesc: "Check an 18-digit resident ID format, birth date and MOD 11-2 checksum locally. Runs in your browser — no upload, no signup, no server, no identity lookup.",
    seoKeywords: ["prc id validator", "chinese id card check", "18 digit id checksum", "resident id format check", "free id validator online", "gb 11643 checksum", "mod 11-2 id check", "no upload id validator", "15 digit id upgrade", "china id checker", "id birth date validation", "browser id checksum tool"],
    description:
      "<p>Check Chinese resident identity numbers for format, a valid birth date, a recognised provincial prefix and the GB 11643 MOD 11-2 check character. The CSV report includes the province, birth date, sequence code, supplied and expected check characters, and the reason for each result.</p>" +
      "<p>Legacy 15-digit numbers are upgraded to 18 digits with a 19xx birth year before checking, and the upgraded value is reported. An 18-digit value must be seventeen digits plus a final digit or X. The birth date is validated as a real calendar date, including leap years.</p>" +
      "<p>This is a format and checksum check only. It does not perform identity verification, does not query any government database, does not prove that a card is genuine and does not resolve the address below provincial level. Nothing is uploaded and no external service is contacted; every calculation runs in this tab.</p>",
    howToUse: [
      { heading: "Paste ID numbers", text: "One per line; 18 characters or a legacy 15-digit number." },
      { heading: "Run the check", text: "Each line is checked independently." },
      { heading: "Read the report", text: "Province, birth date and expected check character are listed." },
      { heading: "Download the CSV", text: "Save the result for offline review." },
    ],
    useCases: [
      { title: "Form validation", text: "Catch mistyped digits before submitting a form." },
      { title: "Data migration", text: "Upgrade legacy 15-digit numbers and flag suspicious ones." },
      { title: "Learning the format", text: "See how the MOD 11-2 check character is derived." },
    ],
    faq: [
      { q: "Does this verify a person's identity?", a: "No. It checks format and checksum only. There is no government lookup, no real-name verification and no proof that the card is valid." },
      { q: "How precise is the area code?", a: "Only provincial level is resolved from the first two digits. City and district codes are not interpreted." },
      { q: "What happens to 15-digit numbers?", a: "They are expanded with a 19xx birth year and a computed check character, and the upgraded value is shown in the reason column." },
      { q: "Why is the check character sometimes X?", a: "MOD 11-2 can produce ten, which the standard writes as X. The tool compares it case-insensitively." },
      { q: "Is my input uploaded?", a: "No. All checks are performed in your browser with no network request." },
    ],
    relatedTools: ["imei-validator", "isbn-validator", "vin-validator", "chinese-text-converter", "json-validator"],
  },

  "vin-validator": {
    title: "VIN Validator",
    desc: "Check a 17-character VIN format and its check digit.",
    icon: "🚗",
    category: CATEGORIES.text,
    seoTitle: "VIN Validator — Free Online Check",
    seoDesc: "Check a 17-character VIN format, check digit and model-year code in bulk. Runs in your browser — no upload, no signup, no server and no vehicle database lookup.",
    seoKeywords: ["vin validator online", "check vin number", "vin check digit calculator", "free vin decoder", "17 digit vin check", "vin transliteration tool", "model year code lookup", "bulk vin validation", "no upload vin checker", "vin format validator", "browser vin check", "vin csv export"],
    description:
      "<p>Validate a vehicle identification number in bulk. The tool checks that the value is exactly 17 characters, that it uses only the allowed alphabet (I, O and Q are forbidden), that the ninth-character check digit matches the transliteration and weight rules, and reads the tenth character as a model-year code.</p>" +
      "<p>The check digit is computed by transliterating each letter to a number, multiplying by the standard positional weights, taking the remainder modulo 11 and writing ten as X. Year codes follow the 30-year cycle, so the same letter can mean different years in different decades; the result reports the current interpretation.</p>" +
      "<p>A valid check digit means only that the string is internally consistent. It does not identify a manufacturer or model, does not confirm recall or ownership history, and says nothing about authenticity. No vehicle database is contacted. Everything happens in your browser and nothing is uploaded.</p>",
    howToUse: [
      { heading: "Paste VINs", text: "One per line; case does not matter." },
      { heading: "Run the check", text: "Format, alphabet and check digit are validated." },
      { heading: "Read the model year", text: "The tenth character is decoded on a 30-year cycle." },
      { heading: "Download the CSV", text: "Keep one row per entered VIN." },
    ],
    useCases: [
      { title: "Data cleanup", text: "Find transcription errors in a fleet spreadsheet." },
      { title: "Form QA", text: "Reject impossible characters before submitting a VIN." },
      { title: "Learning VIN rules", text: "See the expected check digit next to the supplied one." },
    ],
    faq: [
      { q: "Can you tell me the car model?", a: "No. This is a format and checksum validator, not a VIN decoder. It does not query a manufacturer database." },
      { q: "Why are I, O and Q forbidden?", a: "They are easily confused with 1 and 0, so the VIN standard excludes them. A VIN containing one is invalid." },
      { q: "How reliable is the model-year code?", a: "Codes repeat every 30 years. The tool reports the interpretation for the current cycle; context is needed for older vehicles." },
      { q: "Does a valid check digit prove authenticity?", a: "No. It only shows the string follows the checksum rule. Anybody can construct a VIN with a correct digit." },
      { q: "Is my data sent anywhere?", a: "No. Validation is entirely local in your browser." },
    ],
    relatedTools: ["imei-validator", "isbn-validator", "prc-id-validator", "json-validator"],
  },

  "add-prefix-suffix": {
    title: "Add Prefix & Suffix",
    desc: "Add text to the start or end of every line in a list.",
    icon: "🏷️",
    category: CATEGORIES.text,
    seoTitle: "Add Prefix Suffix — Free Online Tool",
    seoDesc: "Add a literal prefix, suffix or numbering to every line of a list locally. Runs in your browser — no upload, no signup, no server and no regular expressions.",
    seoKeywords: ["add prefix to every line", "add suffix to lines online", "bulk line prefix tool", "free text prefix suffix", "number lines tool", "line editor online", "prefix suffix generator", "no upload text tool", "add bullet to each line", "batch text formatter", "browser line prefixer", "csv line prefix tool"],
    description:
      "<p>Add a literal prefix, a literal suffix and optional numbering to each line of a pasted list. Choose the gap between parts, switch between decimal, zero-padded and alphabetic numbering, and optionally skip empty lines.</p>" +
      "<p>The transformation is deliberately simple: each line is treated as plain text and the configured parts are joined in order. That makes it predictable for lists of words, paths, identifiers or URLs. Numbering counts only the lines that remain after empty lines are skipped.</p>" +
      "<p>Because this is literal concatenation, it is not a regular-expression replace and it does not understand CSV quoting, multiline cells or source code syntax. A suffix that needs to match a closing quote must be typed yourself. Everything runs locally in your browser: the list is never uploaded and no account is needed.</p>",
    howToUse: [
      { heading: "Paste your list", text: "One item per line." },
      { heading: "Set prefix and suffix", text: "Type any literal text; quotes and bullets are fine." },
      { heading: "Choose numbering and gap", text: "None, 1., 01. or A., with a space or no gap." },
      { heading: "Copy or download", text: "Take the updated lines from the output box." },
    ],
    useCases: [
      { title: "Preparing lists", text: "Turn plain items into a numbered or bulleted list." },
      { title: "Code snippets", text: "Wrap identifiers in quotes or add a trailing comma." },
      { title: "URL batches", text: "Prefix a common base URL to a list of paths." },
    ],
    faq: [
      { q: "Is this a regex replace?", a: "No. Parts are joined literally to each line. There are no patterns, captures or back-references." },
      { q: "Does it understand CSV?", a: "No. Multiline cells and quoted commas are treated as ordinary text; use a CSV-aware tool for structured data." },
      { q: "How does numbering count skipped lines?", a: "Only lines that survive the skip-empty setting get a number, so numbering stays consecutive." },
      { q: "Can I add a newline as a suffix?", a: "No. Empty lines in the input are preserved or skipped; the output always has one line per kept input line." },
      { q: "Is my list uploaded?", a: "No. The transformation runs in your browser." },
    ],
    relatedTools: ["text-to-binary-converter", "text-formatter", "string-split", "string-join", "slug-generator"],
  },

  "text-to-binary-converter": {
    title: "Text to Binary Converter",
    desc: "Convert UTF-8 text to 8-bit binary and back again.",
    icon: "👽",
    category: CATEGORIES.text,
    seoTitle: "Text to Binary — Free Online Converter",
    seoDesc: "Convert UTF-8 text to grouped 8-bit binary and decode binary back to text. Runs in your browser — no upload, no signup, no server, no external conversion API.",
    seoKeywords: ["text to binary converter", "binary to text online", "utf8 to bits tool", "8 bit binary converter", "free text binary tool", "string to binary code", "binary decoder browser", "no upload converter", "binary with spaces", "text bits converter", "binary to utf8 free", "local text to bits"],
    description:
      "<p>Convert text into its 8-bit binary representation and back. Each character is first encoded as UTF-8, so a byte is always eight digits and an emoji can occupy several bytes. Choose spaces, commas, new lines or no separator, and wrap the result at a chosen number of bytes per line.</p>" +
      "<p>Decoding accepts spaces, commas and new lines between bytes but requires every group to be exactly eight binary digits. A malformed group is reported with its position instead of being silently skipped, because dropping a digit would shift every byte after it.</p>" +
      "<p>This tool handles UTF-8 only. UTF-16, GBK and other legacy encodings are out of scope; use the text encoding converter if you have bytes in another charset. No upload, no signup and no external conversion API are involved — every byte is processed in your browser.</p>",
    howToUse: [
      { heading: "Choose a direction", text: "Text to binary or binary back to text." },
      { heading: "Enter the input", text: "Text is encoded as UTF-8 on the way in." },
      { heading: "Pick formatting", text: "Separator between bytes and bytes per line." },
      { heading: "Copy the result", text: "Download the output as a plain text file." },
    ],
    useCases: [
      { title: "Teaching bits", text: "Show how characters map to bytes and bytes to digits." },
      { title: "Debugging protocols", text: "Inspect the exact bit string a message produces." },
      { title: "Puzzle decoding", text: "Turn a pasted binary string into readable text." },
    ],
    faq: [
      { q: "Does every character become eight bits?", a: "Every byte is eight bits. ASCII characters are one byte; characters outside ASCII, including emoji, take two to four UTF-8 bytes." },
      { q: "Why was my binary rejected?", a: "Each group must be exactly eight 0/1 digits. Fewer or more digits are reported with the group number rather than guessed." },
      { q: "Can I decode UTF-16 or GBK?", a: "No. This tool is UTF-8 only. Use the text encoding converter for other character sets." },
      { q: "What do commas and new lines do?", a: "They are accepted as separators when decoding and can be chosen as output separators when encoding. They are not part of the bytes." },
      { q: "Is my text uploaded?", a: "No. Conversion happens locally in your browser." },
    ],
    relatedTools: ["base16-decoder", "base85-encoder", "add-prefix-suffix", "text-encoding-converter", "byte-converter"],
  },

  // ==================== InBrowser B4 T18: colour / font / markup (2026-12) ====================
  "color-contrast-matrix": {
    title: "Color Contrast Matrix",
    desc: "Check every foreground and background pair for WCAG AA.",
    icon: "🎨",
    category: CATEGORIES.image,
    seoTitle: "Color Contrast Matrix — Free Online",
    seoDesc: "Check every foreground and background HEX pair for WCAG AA and AAA contrast locally. Runs in your browser — no upload, no signup, no server. Grid view.",
    seoKeywords: ["color contrast matrix", "wcag contrast checker", "hex contrast grid", "aa contrast calculator", "aaa contrast tool", "free contrast matrix", "foreground background checker", "no upload color tool", "browser contrast grid", "wcag 2.1 ratio", "contrast pair checker", "local accessibility tool"],
    description:
      "<p>Paste two to twelve HEX colours and get a full N×N grid of contrast ratios. Every cell shows the ratio and whether it passes AA for normal text, AA for large text, or fails. The diagonal compares a colour with itself and always reads 1:1.</p>" +
      "<p>Ratios use WCAG 2.1 relative luminance in the sRGB colour space. Normal text needs 4.5:1, large text 3:1, AAA normal 7:1 and AAA large 4.5:1. The tool does not compute APCA and does not accept alpha channels: composite a transparent colour onto its intended background first.</p>" +
      "<p>This is a numerical check, not a judgement about whether a palette looks good or whether your font is actually large enough to qualify. Everything runs locally in your browser — colours are never uploaded and no account is required.</p>",
    howToUse: [
      { heading: "Paste colours", text: "HEX values separated by spaces, commas or new lines." },
      { heading: "Build the grid", text: "Each row is a foreground, each column a background." },
      { heading: "Read the flags", text: "AA, AA-large or fail for each pairing." },
      { heading: "Copy or download", text: "Save the tab-separated grid for a design review." },
    ],
    useCases: [
      { title: "Design systems", text: "Check all theme colours against each other at once." },
      { title: "Accessibility review", text: "Find pairs that only pass for large text." },
      { title: "Documentation", text: "Export a matrix showing why a pairing was rejected." },
    ],
    faq: [
      { q: "Does this support APCA?", a: "No. It implements WCAG 2.1 relative luminance only. APCA uses a different model and is not included." },
      { q: "Can I use transparent colours?", a: "No. Alpha values are not accepted. Composite the colour onto the background it will actually sit on, then paste the resulting HEX." },
      { q: "What counts as large text?", a: "WCAG defines it roughly as 18 pt regular or 14 pt bold. The tool reports the large-text threshold; your typography must meet the definition." },
      { q: "Why is a cell marked AA-large but not AA?", a: "Its ratio is at least 3:1 but below 4.5:1, so it is acceptable only for large text." },
      { q: "Are my colours uploaded?", a: "No. The matrix is computed in your browser." },
    ],
    relatedTools: ["color-palette-generator", "color-contrast", "color-picker", "color-converter", "delta-e-2000-calculator"],
  },

  "color-palette-generator": {
    title: "Color Palette Generator",
    desc: "Build six HEX colour schemes from one starting colour.",
    icon: "🌈",
    category: CATEGORIES.image,
    seoTitle: "Color Palette Generator — Free Online",
    seoDesc: "Build six HEX colour schemes from one starting colour in your browser. No upload, no signup, no server — every palette is generated locally. Six schemes.",
    seoKeywords: ["color palette generator", "hex scheme maker", "complementary colors online", "analogous palette tool", "triadic color generator", "free palette builder", "hsl color scheme", "no upload color tool", "tetradic colors", "split complementary palette", "browser palette maker", "monochrome colors"],
    description:
      "<p>Type one HEX colour and get six practical schemes: complementary, analogous, triadic, tetradic, split complementary and monochromatic. Each scheme lists its HEX values with a live swatch preview, ready to copy into a design file.</p>" +
      "<p>The schemes are computed by shifting hue and lightness in HSL. That is fast and predictable, but it is not a perceptually uniform colour space: equal hue steps do not always look equally spaced, and a generated combination may not be readable as text on a page.</p>" +
      "<p>Use the colour contrast matrix to check any foreground/background pairing before shipping it, and the colour-blindness simulator if the palette carries meaning. No colours are uploaded: the whole calculation happens locally in your browser.</p>",
    howToUse: [
      { heading: "Enter a HEX colour", text: "Three or six digits; the preview updates immediately." },
      { heading: "Review six schemes", text: "Each row is one scheme with its HEX values." },
      { heading: "Compare swatches", text: "The preview shows how the mixed colours look together." },
      { heading: "Copy a value", text: "Use the result table's Copy button to take the schemes." },
    ],
    useCases: [
      { title: "Brand exploration", text: "Start from a primary colour and see plausible companions." },
      { title: "Chart colours", text: "Generate a related set for series in a dashboard." },
      { title: "Teaching colour", text: "Show the difference between hue families and tints." },
    ],
    faq: [
      { q: "Are these perceptually uniform palettes?", a: "No. They use HSL arithmetic, which is simple but not perceptually uniform. Judge the swatches and run a contrast check before using them." },
      { q: "Does it check colour blindness?", a: "No. Use the colour-blindness simulator from the related tools for that check." },
      { q: "Can I start from RGB or HSL?", a: "This page takes HEX only. Convert your input with the colour converter first." },
      { q: "Which scheme should I choose?", a: "It depends on the job. Complementary gives strong contrast; analogous is quieter; monochromatic is safest for a single-hue interface." },
      { q: "Is my colour uploaded?", a: "No. Everything is computed in your browser." },
    ],
    relatedTools: ["color-contrast-matrix", "color-picker", "color-converter", "image-color-palette", "delta-e-2000-calculator"],
  },

  "delta-e-2000-calculator": {
    title: "Delta E 2000 Calculator",
    desc: "Compute CIEDE2000 colour difference for Lab pairs.",
    icon: "📐",
    category: CATEGORIES.image,
    seoTitle: "Delta E 2000 — Free Online Calculator",
    seoDesc: "Compute CIEDE2000 colour difference from pasted Lab pairs and download a CSV report. Runs in your browser — no upload, no signup, no server. CSV output.",
    seoKeywords: ["delta e 2000 calculator", "ciede2000 online", "lab color difference", "delta e calculator free", "color difference csv", "ciede2000 formula tool", "lab d65 calculator", "free delta e tool", "color tolerance checker", "no upload color calculator", "browser lab tool", "print color comparison"],
    description:
      "<p>Paste CSV rows of paired Lab values and get the CIEDE2000 colour difference for each row, with a small verdict such as just noticeable or clear difference. The output is CSV so it can go straight back into a spreadsheet or quality report.</p>" +
      "<p>Input must be Lab (D65). HEX, RGB and LCh are deliberately not accepted: converting them first would require assumptions about white point and colour management that this tool cannot verify. L must be between 0 and 100; a and b are open numbers.</p>" +
      "<p>The implementation follows the CIEDE2000 formula with its weighting and hue-rotation terms. A tolerance near 1–2.3 is a common rule of thumb, not a specification — set your own threshold for your workflow. No colour database is contacted, and every line is computed locally in your browser.</p>",
    howToUse: [
      { heading: "Prepare Lab pairs", text: "One row per pair: label,target L,a,b,measured L,a,b." },
      { heading: "Paste the CSV", text: "Comma separated; a header row is not required." },
      { heading: "Compute", text: "Read deltaE00 and the short verdict for each row." },
      { heading: "Download", text: "Save the CSV report for further analysis." },
    ],
    useCases: [
      { title: "Print QA", text: "Compare a measured swatch with its Lab target." },
      { title: "Material matching", text: "Rank samples by perceptual difference." },
      { title: "Formula testing", text: "Check an implementation against published CIEDE2000 examples." },
    ],
    faq: [
      { q: "Can I paste HEX or RGB?", a: "No. This tool only accepts Lab (D65) values. Converting from HEX would need a white point and colour profile the page cannot verify." },
      { q: "What tolerance should I use?", a: "A ΔE00 near 1 is often imperceptible and 2.3 just noticeable, but real tolerances are industry and material specific." },
      { q: "How accurate is the formula?", a: "The full CIEDE2000 terms are implemented with double-precision maths. Small rounding differences from other implementations are expected." },
      { q: "Does it convert colour spaces?", a: "No. There is no colour management or gamut conversion here." },
      { q: "Is my data uploaded?", a: "No. Calculations happen locally in your browser." },
    ],
    relatedTools: ["color-contrast-matrix", "color-palette-generator", "color-converter", "image-color-palette"],
  },

  "font-file-viewer": {
    title: "Font File Viewer",
    desc: "Inspect TTF, OTF and WOFF font tables and preview glyphs.",
    icon: "🔤",
    category: CATEGORIES.dev,
    seoTitle: "Font File Viewer — Free Online Tool",
    seoDesc: "Inspect a local TTF, OTF or WOFF font's tables and preview it in your browser. No upload, no signup, no server — your font stays on this device. Table list.",
    seoKeywords: ["font file viewer", "inspect ttf tables", "otf font viewer online", "woff font inspector", "font name table reader", "free font analyzer", "browser font preview", "no upload font tool", "list font tables", "glyph preview tool", "font metadata checker", "local font viewer"],
    description:
      "<p>Choose a font from your device and read its table directory, format and name records without uploading it. The viewer lists table tags with their sizes and shows family, subfamily, full name and version from the name table where present.</p>" +
      "<p>For TTF and WOFF1 files the page also tries to register the bytes as a browser FontFace, so the preview box renders with your actual font. WOFF2 is deliberately limited to browser preview: its tables are compressed with Brotli and cannot be decoded by this lightweight reader, so the page says so instead of showing wrong values.</p>" +
      "<p>Variable font axes depend on the browser's own support and are not interpreted here. Files are capped at 30 MB to keep the tab responsive. Nothing is uploaded, logged or stored — the file is read with File.arrayBuffer in your browser.</p>",
    howToUse: [
      { heading: "Choose a font", text: "TTF, OTF, WOFF or WOFF2 up to 30 MB." },
      { heading: "Read the metadata", text: "Format, table count and name records are shown." },
      { heading: "Preview text", text: "Type your own sample to see the font in use." },
      { heading: "Compare tables", text: "The table list shows which features the font contains." },
    ],
    useCases: [
      { title: "Font intake", text: "Check what a client delivered before installing it." },
      { title: "Debugging", text: "Confirm a font actually contains the expected tables." },
      { title: "Teaching", text: "Show that a font is a container of named tables." },
    ],
    faq: [
      { q: "Can it read WOFF2 tables?", a: "No. WOFF2 uses Brotli and a transformed glyf table. The browser can preview it, but table details need TTF, OTF or WOFF1." },
      { q: "Does it check glyph quality?", a: "No. It reads metadata and table sizes; it does not judge outlines, hinting or spacing." },
      { q: "Are variable axes supported?", a: "Only whatever the browser itself does when it renders the FontFace. This page does not list or control axes." },
      { q: "What is the size limit?", a: "30 MB per file. Larger fonts make the tab unresponsive and are rejected locally." },
      { q: "Is my font uploaded?", a: "No. It is read locally in your browser." },
    ],
    relatedTools: ["font-glyph-checker", "font-subset-generator", "font-to-woff2", "local-font-book", "svg-editor"],
  },

  "font-glyph-checker": {
    title: "Font Glyph Checker",
    desc: "Find characters missing from a font you upload locally.",
    icon: "🔍",
    category: CATEGORIES.dev,
    seoTitle: "Font Glyph Checker — Free Online",
    seoDesc: "Find characters missing from a font you choose locally and get a coverage report. Runs in your browser — no upload, no signup, no server. Formats 4/12.",
    seoKeywords: ["font glyph checker", "check missing glyphs", "font coverage tool", "cmap reader online", "unicode coverage checker", "free font character check", "browser glyph checker", "no upload font tool", "check font for characters", "cmap format 4", "font missing characters", "local font tester"],
    description:
      "<p>Select a TTF, OTF or WOFF1 font and paste the characters your project needs. The tool reads the font's cmap table, lists every missing character with its Unicode code point and reports the percentage of characters covered.</p>" +
      "<p>Only cmap formats 4 and 12 are supported, which covers the common BMP and full-Unicode fonts. A WOFF2 input is refused rather than silently misread. The check answers a narrow question: does the font map this code point to a glyph?</p>" +
      "<p>It does not tell you whether the glyph looks right, whether ligatures or stylistic sets are present, or whether the font licence permits your use. Files are read locally with File.arrayBuffer; nothing is uploaded and no server is involved.</p>",
    howToUse: [
      { heading: "Choose a font", text: "TTF, OTF or WOFF1 up to 30 MB." },
      { heading: "Paste characters", text: "Any text, including emoji and non-Latin scripts." },
      { heading: "Read the report", text: "Missing characters and their code points are listed." },
      { heading: "Check coverage", text: "The percentage tells you how much of the text is mapped." },
    ],
    useCases: [
      { title: "Localisation QA", text: "Check a font before shipping a new language." },
      { title: "Icon fonts", text: "Verify that all code points used in CSS exist." },
      { title: "Font selection", text: "Compare candidate fonts against your real content." },
    ],
    faq: [
      { q: "Does this work with WOFF2?", a: "No. WOFF2 needs Brotli decoding that this simple reader does not do. The page rejects it rather than giving a false answer." },
      { q: "Which cmap formats are read?", a: "Format 4 for the BMP and format 12 for full Unicode. Other formats are reported as unsupported." },
      { q: "Does a mapped glyph look correct?", a: "That is not checked. This is a character-map test, not a visual or linguistic review." },
      { q: "Are ligatures checked?", a: "No. Only single code points are tested; OpenType features and substitution rules are out of scope." },
      { q: "Is my font uploaded?", a: "No. Reading and comparison happen in your browser." },
    ],
    relatedTools: ["font-file-viewer", "font-subset-generator", "font-to-woff2", "ipa-keyboard", "unicode"],
  },

  "font-subset-generator": {
    title: "Font Subset Generator",
    desc: "List the glyphs you need and get a CSS unicode-range rule.",
    icon: "📋",
    category: CATEGORIES.dev,
    seoTitle: "Font Subset Planner — Free Online",
    seoDesc: "Plan a font subset with code points, CSS unicode-range and a coverage report. Runs in your browser — no upload, no signup, no font encoding. CSS included.",
    seoKeywords: ["font subset planner", "unicode range generator", "css unicode-range tool", "list font code points", "subset font online", "font coverage report", "free subset planner", "no upload font tool", "codepoint list generator", "font subset css", "browser font planner", "glyph coverage tool"],
    description:
      "<p>Upload a font and paste the characters you plan to use. The planner reads the cmap table, lists the supported code points, names the missing ones and writes a CSS <code>@font-face</code> rule with a matching <code>unicode-range</code>.</p>" +
      "<p>This is a planning tool, not a font encoder. It does not produce a subset font binary — that requires a font editor or server-side library. The CSS it generates is a starting point you can pair with a subset file created elsewhere.</p>" +
      "<p>Coverage is reported honestly: characters present in the cmap count as covered, missing ones are listed with their code points. WOFF2 input is not supported, and only cmap formats 4 and 12 are read. Everything happens locally in your browser; nothing is uploaded or stored.</p>",
    howToUse: [
      { heading: "Choose a font", text: "TTF, OTF or WOFF1 up to 30 MB." },
      { heading: "Paste required text", text: "Only these characters enter the subset plan." },
      { heading: "Review coverage", text: "Present and missing code points are separated." },
      { heading: "Copy the CSS", text: "Take the unicode-range rule into your stylesheet." },
    ],
    useCases: [
      { title: "Performance planning", text: "See exactly which code points a subset would need." },
      { title: "CSS setup", text: "Generate a unicode-range rule for a self-hosted font." },
      { title: "Coverage reports", text: "Document what a font cannot render in your UI." },
    ],
    faq: [
      { q: "Can I download a subset font?", a: "No. This is a subset planner, not a font encoder. It never claims to produce a font binary." },
      { q: "What do I do with the CSS?", a: "Create the subset file with a font editor or server tool, then use the generated unicode-range rule to load only when needed." },
      { q: "Why is WOFF2 rejected?", a: "Its compressed table format is outside this lightweight reader. Use a TTF, OTF or WOFF1 source." },
      { q: "Does coverage mean the glyph looks right?", a: "No. It only means the cmap maps the code point. Visual review is still necessary." },
      { q: "Is my font uploaded?", a: "No. The plan is generated in your browser." },
    ],
    relatedTools: ["font-file-viewer", "font-glyph-checker", "font-to-woff2", "local-font-book"],
  },

  "font-to-woff2": {
    title: "Font to WOFF2",
    desc: "Inspect a font and export a WOFF web font locally.",
    icon: "🅆",
    category: CATEGORIES.dev,
    seoTitle: "Font to WOFF — Free Online Tool",
    seoDesc: "Convert a local TTF or OTF font to a WOFF web font in your browser. No upload, no signup, no server — the download is honestly named .woff. File is .woff.",
    seoKeywords: ["font to woff converter", "ttf to woff online", "otf to woff free", "web font converter", "compress font locally", "woff encoder browser", "no upload font converter", "font compression tool", "ttf web font", "free woff maker", "local font converter", "font file optimizer"],
    description:
      "<p>Choose one or more TTF or OTF fonts and compress their tables with <code>CompressionStream(\"deflate\")</code> into a standard WOFF1 container. The download is named <code>.woff</code> and the page states the format prominently.</p>" +
      "<p>The title keeps the familiar font-to-woff2 wording so people looking for a web-font converter find it, but the actual output is WOFF1. Browsers have no WOFF2 encoder; the approved WASM encoder cannot be bundled for the web because it statically requires Node's fs and path modules. This is an honest fallback, not a hidden downgrade.</p>" +
      "<p>CFF outlines and variable-font tables are copied through rather than transformed, so their fidelity and size can differ from a dedicated converter. Files are read locally and capped at 30 MB. Nothing is uploaded, and the size comparison is computed in this tab.</p>",
    howToUse: [
      { heading: "Choose TTF or OTF", text: "Up to ten files, 30 MB each." },
      { heading: "Wait for local compression", text: "Tables are deflated in this browser, not on a server." },
      { heading: "Compare sizes", text: "The report says whether compression actually helped." },
      { heading: "Download .woff", text: "The extension matches the real output format." },
    ],
    useCases: [
      { title: "Web font packaging", text: "Make a WOFF1 file for a self-hosted font." },
      { title: "Size experiments", text: "See how much table compression saves for a given font." },
      { title: "Batch preparation", text: "Convert several regular fonts in one pass." },
    ],
    faq: [
      { q: "Is this really WOFF2?", a: "No. It outputs WOFF1 with a .woff extension. The page says so at the top, and the download name matches what you get." },
      { q: "Why not use a WASM encoder?", a: "The approved wawoff2 build statically requires Node's fs and path modules, so it cannot be bundled into a browser page. Rather than ship a broken tool, this page uses an honest WOFF1 fallback." },
      { q: "Are variable fonts preserved?", a: "Their tables are copied, not transformed. Browser support for the axes still varies and size savings may be smaller." },
      { q: "Can I convert WOFF2 input?", a: "No. This tool accepts TTF and OTF source fonts only." },
      { q: "Is my font uploaded?", a: "No. Compression and download happen in your browser." },
    ],
    relatedTools: ["font-file-viewer", "font-subset-generator", "font-glyph-checker", "image-convert", "css-minifier"],
  },

  "html-to-png-converter": {
    title: "HTML to PNG Converter",
    desc: "Render self-contained HTML into a PNG image locally.",
    icon: "🖼️",
    category: CATEGORIES.dev,
    seoTitle: "HTML to PNG — Free Online Converter",
    seoDesc: "Render self-contained HTML to PNG with an in-browser snapshot. No upload, no signup, no server, no scripts — the image is drawn locally. PNG up to 4K.",
    seoKeywords: ["html to png converter", "html snapshot tool", "render html image", "foreignobject html png", "free html to image", "browser html screenshot", "no upload html converter", "inline css to png", "html card to image", "offline html renderer", "png export html", "local html snapshot"],
    description:
      "<p>Paste self-contained HTML and CSS, set a canvas size, and get a PNG rendered entirely in your browser. The tool wraps the markup in an SVG foreignObject, draws it to a canvas and lets you export at 1× or 2×.</p>" +
      "<p>Only inline markup works: JavaScript is never executed, external images and fonts are not fetched, and <code>@import</code> rules are ignored. Forms and iframes can render blank inside a foreignObject. Unsupported CSS degrades, and Safari may paint a foreignObject differently from Chrome.</p>" +
      "<p>Warnings are shown for scripts, remote assets and form controls so you know what was left out. Output is capped at 4096 px. Nothing is uploaded — no screenshot service is contacted, and the PNG is drawn on your device.</p>",
    howToUse: [
      { heading: "Paste HTML", text: "Use inline CSS; no scripts or external URLs." },
      { heading: "Set width and height", text: "Up to 4096 px on each side." },
      { heading: "Check the preview", text: "Read any warnings about unsupported content." },
      { heading: "Export PNG", text: "Choose 1× or 2× and save the image." },
    ],
    useCases: [
      { title: "Social cards", text: "Render a simple text-and-colour card locally." },
      { title: "Bug reports", text: "Turn a small HTML snippet into an image attachment." },
      { title: "Teaching", text: "Show how markup becomes pixels without a server." },
    ],
    faq: [
      { q: "Does it run JavaScript?", a: "No. Scripts in the pasted HTML are not executed and a warning is shown. The snapshot is markup and CSS only." },
      { q: "Can it load external images or fonts?", a: "No. Remote URLs are not fetched. Use data URLs or inline styles if you need an asset." },
      { q: "Why does Safari look different?", a: "SVG foreignObject rendering differs between engines. Some CSS properties degrade or do not apply at all." },
      { q: "What is the output limit?", a: "4096 px per side. Larger canvases can fail in some browsers, so the tool refuses them." },
      { q: "Is my HTML uploaded?", a: "No. Rendering happens in your browser with no network request for your content." },
    ],
    relatedTools: ["svg-to-image-converter", "markdown-local-link-checker", "css-minifier", "css-specificity-calculator", "meta-tags-generator", "html-formatter"],
  },

  "jwk-pem-converter": {
    title: "JWK to PEM Converter",
    desc: "Convert RSA and EC keys between JWK and PEM locally.",
    icon: "🔑",
    category: CATEGORIES.dev,
    seoTitle: "JWK PEM Converter — Free Online",
    seoDesc: "Convert RSA and EC keys between JWK and PEM in your browser. Private keys stay in this tab — no upload, no signup and no server requests. WebCrypto only.",
    seoKeywords: ["jwk to pem converter", "pem to jwk online", "rsa key converter", "ec key format tool", "webcrypto pem export", "free jwk converter", "private key to pem", "no upload key tool", "spki pkcs8 converter", "jwk json to pem", "browser key converter", "local key format tool"],
    description:
      "<p>Convert bare RSA and EC keys between JSON Web Key format and PEM. JWK → PEM produces a public SPKI or private PKCS8 block; PEM → JWK reads either block and returns the key as JSON.</p>" +
      "<p>WebCrypto performs the import and export in this tab, so the page needs HTTPS or localhost. OKP keys such as Ed25519 depend on browser support and are reported as unsupported rather than converted incorrectly. Encrypted private keys and X.509 certificates are not handled — this tool is for bare keys only.</p>" +
      "<p>Public keys are not secrets, but private keys are: nothing is uploaded, logged or saved, and the result exists only in the output box until you copy it. Clearing the page removes the key bytes from this session.</p>",
    howToUse: [
      { heading: "Choose a direction", text: "JWK → PEM or PEM → JWK." },
      { heading: "Paste the key", text: "A JSON JWK object or a full PEM block." },
      { heading: "Select public or private", text: "For JWK → PEM, choose SPKI or PKCS8." },
      { heading: "Copy the result", text: "Download as .pem or .jwk.json." },
    ],
    useCases: [
      { title: "Config migration", text: "Move a key between tools that use different formats." },
      { title: "API setup", text: "Prepare a public key for a service that expects PEM." },
      { title: "Debugging", text: "Inspect the JWK fields behind a PEM key." },
    ],
    faq: [
      { q: "Does it support Ed25519?", a: "OKP support varies across browsers. This tool refuses OKP rather than returning a wrong conversion; use RSA or EC keys." },
      { q: "Can it read certificates?", a: "No. Only bare SPKI and PKCS8 blocks are accepted. Certificate chains and encrypted private keys are out of scope." },
      { q: "Why does the page need HTTPS?", a: "WebCrypto's subtle API is available only in secure contexts. Localhost works too." },
      { q: "Is my private key stored?", a: "No. There is no localStorage, no logging and no server call. The key stays in this tab." },
      { q: "Can I use this offline?", a: "Yes, once the page is loaded. No external service is contacted for any conversion." },
    ],
    relatedTools: ["jwt", "jwt-generator", "hmac-generator", "saml-response-viewer", "base64"],
  },

  "css-specificity-calculator": {
    title: "CSS Specificity Calculator",
    desc: "Score CSS selectors including :is(), :where() and :has().",
    icon: "#️⃣",
    category: CATEGORIES.dev,
    seoTitle: "CSS Specificity — Free Online Tool",
    seoDesc: "Score CSS selectors including :is(), :where() and :has() locally. Runs in your browser — no upload, no signup, no server, no stylesheet sent. Sorted output.",
    seoKeywords: ["css specificity calculator", "selector specificity tool", "is where has specificity", "css cascade calculator", "specificity tuple checker", "free css tool", "browser css calculator", "no upload css tool", "id class type score", "selector priority tool", "css debugging tool", "local specificity checker"],
    description:
      "<p>Paste a list of CSS selectors and get each one's (ID, CLASS, TYPE) tuple, sorted from highest to lowest specificity. The scorer understands <code>:is()</code>, <code>:where()</code>, <code>:has()</code> and <code>:not()</code> using the modern rule: <code>:where()</code> contributes zero, while the others take the highest-scoring argument.</p>" +
      "<p>Attribute selectors count as one class-level token. Pseudo-elements and combinators are handled in the familiar simplified way. Nested CSS, <code>@scope</code> and <code>:nth-child(… of …)</code> are not modelled; the tool reports them as unsupported rather than returning a plausible-looking wrong number.</p>" +
      "<p>Specificity is only one part of the cascade — source order, layers, importance and inline styles also matter. The page makes no network request and does not fetch your stylesheet; every selector is scored locally in your browser.</p>",
    howToUse: [
      { heading: "Paste selectors", text: "One per line, in any order." },
      { heading: "Score them", text: "The tuple and a short explanation are shown." },
      { heading: "Read the order", text: "Results are sorted from most to least specific." },
      { heading: "Export", text: "Download the tab-separated list for review." },
    ],
    useCases: [
      { title: "Cascade debugging", text: "Find why one rule keeps winning." },
      { title: "Refactoring", text: "Compare an old selector with its proposed replacement." },
      { title: "Teaching", text: "Show how :where() differs from :is()." },
    ],
    faq: [
      { q: "Is this a full CSS parser?", a: "No. It is a simplified selector scorer. Nesting, @scope and complex functional pseudo-classes are reported as unsupported." },
      { q: "How are :is() and :has() scored?", a: "They take the specificity of the highest-scoring argument, matching the CSS specification." },
      { q: "How much is :where() worth?", a: "Zero. That is its purpose — to add grouping without affecting specificity." },
      { q: "Does this decide which rule wins?", a: "No. Layers, importance, source order and inline styles also affect the cascade." },
      { q: "Is my stylesheet uploaded?", a: "No. Only the selectors you paste are scored, locally in your browser." },
    ],
    relatedTools: ["css-minifier", "html-formatter", "html-to-png-converter", "gradient-generator", "meta-tags-generator"],
  },

  "markdown-local-link-checker": {
    title: "Markdown Link Checker",
    desc: "Find broken local links and heading anchors in Markdown.",
    icon: "🔗",
    category: CATEGORIES.dev,
    seoTitle: "Markdown Link Checker — Free Offline",
    seoDesc: "Check relative links and heading anchors in local Markdown files. Runs in your browser — no upload, no signup, no server, no crawling of URLs. TXT export.",
    seoKeywords: ["markdown link checker", "check local markdown links", "heading anchor validator", "offline markdown checker", "broken relative link tool", "free markdown validator", "browser link checker", "no upload markdown tool", "check markdown anchors", "local file link check", "docs link audit", "markdown QA tool"],
    description:
      "<p>Select up to 200 local Markdown files and check every relative link against the files you provided. The report lists missing targets and heading anchors that do not exist, with file name and line number for each problem.</p>" +
      "<p>External URLs, mailto links and data URLs are skipped: there is no network request at all. Heading anchors follow common GitHub rules — lower case, punctuation removed, spaces turned into dashes — so a renderer with different slug rules may disagree.</p>" +
      "<p>Folder selection needs a browser with the File System Access API; otherwise use multi-select. This checks only the files you selected, not your whole disk and not any remote site. Nothing is uploaded; reading and comparison happen entirely in your browser.</p>",
    howToUse: [
      { heading: "Select Markdown files", text: "Up to 200 .md files from your device." },
      { heading: "Read the report", text: "Broken links show the file, line and target." },
      { heading: "Fix your sources", text: "Correct the path or the heading slug." },
      { heading: "Download the report", text: "Save a plain-text list of problems." },
    ],
    useCases: [
      { title: "Docs QA", text: "Check links before publishing a documentation set." },
      { title: "Blog drafts", text: "Verify internal links across a folder of posts." },
      { title: "Migration", text: "Find stale paths after moving files." },
    ],
    faq: [
      { q: "Does it check external URLs?", a: "No. There are no network requests. External links are skipped and only relative targets are checked." },
      { q: "Can it scan my whole project folder?", a: "Only files you explicitly select. Folder picking depends on browser support; otherwise use multi-select." },
      { q: "Are heading slugs exactly GitHub's?", a: "They follow common GitHub-style rules, which are an approximation. Renderers with different slug algorithms can disagree." },
      { q: "Does it check images?", a: "Image links with relative paths are checked like normal links. Remote images are skipped." },
      { q: "Are my files uploaded?", a: "No. Files are read in your browser and never leave it." },
    ],
    relatedTools: ["markdown", "html-to-png-converter", "sitemap-compare", "file-viewer", "content-studio"],
  },

  // ==================== InBrowser B4 T19: i18n / text visuals (2026-12) ====================
  "chinese-text-converter": {
    title: "Simplified Traditional Chinese Converter",
    desc: "Convert between Simplified and Traditional Chinese locally.",
    icon: "🈶",
    category: CATEGORIES.text,
    seoTitle: "Chinese Converter — Free Online Tool",
    seoDesc: "Convert Simplified and Traditional Chinese character by character in your browser. No upload, no signup, no server — local dictionary tables. Covers 3500.",
    seoKeywords: ["simplified traditional converter", "chinese converter online", "简体转繁体", "traditional to simplified", "free chinese converter", "unihan character map", "no upload chinese tool", "browser chinese converter", "3500 common hanzi", "character conversion tool", "local chinese converter", "simplified chinese translator"],
    description:
      "<p>Convert Chinese text between Simplified and Traditional characters using a table generated from Unicode Unihan. Each character is mapped independently and the report says how many characters changed and how many fell outside the table.</p>" +
      "<p>The snapshot covers about 3,500 common Hanzi selected from the GB 2312 level-1 set. Rare and newly coined characters are left exactly as typed rather than guessed. The reverse table is derived from the forward table so the two directions cannot disagree.</p>" +
      "<p>This is not regional wording conversion: phrases like 程序/程式 are not rewritten, and the tool does not apply Taiwan-specific vocabulary or phrase-level rules. Everything runs in your browser; the text is never uploaded or stored.</p>",
    howToUse: [
      { heading: "Paste Chinese text", text: "Any Simplified or Traditional text." },
      { heading: "Pick a direction", text: "Simplified → Traditional or the reverse." },
      { heading: "Read the report", text: "Changed and uncovered counts are printed under the result." },
      { heading: "Copy the output", text: "Take the converted text or download it." },
    ],
    useCases: [
      { title: "Reading legacy text", text: "Convert an old document to the script you know." },
      { title: "Localisation drafts", text: "Produce a first-pass version for another region." },
      { title: "Data cleanup", text: "Normalise mixed-script text fields." },
    ],
    faq: [
      { q: "Does it cover every Chinese character?", a: "No. The table covers about 3,500 common characters from Unihan; anything outside that snapshot is left unchanged and counted in the report." },
      { q: "Does it change regional vocabulary?", a: "No. It maps characters one by one. Words that differ by region, such as 程序 and 程式, are not rewritten." },
      { q: "Is Taiwan-specific Chinese included?", a: "No. The output follows the standard character equivalents in Unihan, not every local glyph preference." },
      { q: "Can it handle phrases with multiple readings?", a: "This converter does not need readings; it only swaps characters, so phrase context is irrelevant." },
      { q: "Is my text uploaded?", a: "No. Conversion happens in your browser with a committed local table." },
    ],
    relatedTools: ["chinese-text-formatter", "chinese-to-pinyin", "chinese-uppercase-number-converter", "text-formatter", "unicode"],
  },

  "chinese-text-formatter": {
    title: "Chinese Text Formatter",
    desc: "Add spaces between Chinese text and Latin words or numbers.",
    icon: "📝",
    category: CATEGORIES.text,
    seoTitle: "Chinese Text Formatter — Free Tool",
    seoDesc: "Add spaces between Chinese text and Latin words or numbers with simple rules. Runs in your browser — no upload, no signup, no server. Spacing rules only.",
    seoKeywords: ["chinese text formatter", "add spaces chinese english", "cjk spacing tool", "chinese punctuation formatter", "free chinese format", "browser text formatter", "no upload formatter", "han latin spacing", "chinese typography tool", "text spacing rules", "online chinese editor", "local text cleanup"],
    description:
      "<p>Apply a small set of typographic rules to mixed Chinese and Latin text: insert a space where Han characters meet letters or digits, tidy spaces before closing punctuation, and collapse repeated spaces.</p>" +
      "<p>The rules are deliberately simple and predictable. They do not rewrite words, convert full-width characters, change vertical writing or apply any particular house style. A report counts the edits so you can see what changed.</p>" +
      "<p>Different publications disagree about CJK spacing, so review the result rather than treating it as authoritative. No text is uploaded: the transformation happens in your browser and the pasted content stays on this device.</p>",
    howToUse: [
      { heading: "Paste mixed text", text: "Chinese with English words, numbers or URLs." },
      { heading: "Format", text: "Spacing rules are applied immediately." },
      { heading: "Review the count", text: "The footer says how many edits were made." },
      { heading: "Copy", text: "Take the formatted text or download it." },
    ],
    useCases: [
      { title: "Blog editing", text: "Make mixed-language paragraphs easier to read." },
      { title: "Documentation", text: "Normalise spacing across a translated page." },
      { title: "Data cleanup", text: "Tidy user-submitted text before storage." },
    ],
    faq: [
      { q: "Does it change the words?", a: "No. Only whitespace around Han/Latin boundaries and punctuation is changed; the characters themselves are untouched." },
      { q: "Does it convert full-width forms?", a: "No. Full-width Latin letters and punctuation stay as typed." },
      { q: "Will this match my style guide?", a: "Maybe not. Different publications have different CJK spacing rules; treat the result as a first pass." },
      { q: "Does it handle vertical text?", a: "No. Vertical writing is out of scope." },
      { q: "Is my text uploaded?", a: "No. Formatting runs locally in your browser." },
    ],
    relatedTools: ["chinese-text-converter", "chinese-to-pinyin", "add-prefix-suffix", "text-formatter", "censor"],
  },

  "chinese-to-pinyin": {
    title: "Chinese to Pinyin",
    desc: "Convert common Chinese characters to Pinyin with tones.",
    icon: "🅿️",
    category: CATEGORIES.text,
    seoTitle: "Chinese to Pinyin — Free Online",
    seoDesc: "Convert common Chinese characters to Pinyin with tone marks or numbers. Runs in your browser — no upload, no signup, no server. 3500 common characters.",
    seoKeywords: ["chinese to pinyin", "pinyin converter online", "汉字转拼音", "pinyin with tones", "numbered pinyin tool", "free pinyin converter", "unihan kmandarin", "no upload pinyin", "browser chinese pinyin", "tone marks converter", "3500 hanzi pinyin", "local chinese transliteration"],
    description:
      "<p>Turn common Han characters into Pinyin with tone marks, trailing tone numbers, or no tone at all. Non-Han text passes through unchanged, and a report counts honoured and uncovered characters.</p>" +
      "<p>Readings come from the Unicode Unihan kMandarin field for the same 3,500-character snapshot used by the converter. Where a character has several readings, only its most common one is stored: this tool does not disambiguate homographs from context.</p>" +
      "<p>The gap between syllables can be a space or nothing. Because everything runs in your browser, the text is never sent to a translation API and no account is involved. Use the report to see exactly which characters were outside the table.</p>",
    howToUse: [
      { heading: "Paste Chinese text", text: "Any text containing common Han characters." },
      { heading: "Choose a tone style", text: "Marks, numbers or plain letters." },
      { heading: "Pick a gap", text: "Spaces or no separator between syllables." },
      { heading: "Copy the Pinyin", text: "Download the result as a text file." },
    ],
    useCases: [
      { title: "Language learning", text: "See tone marks beside unfamiliar characters." },
      { title: "Flashcards", text: "Generate readings for a study list." },
      { title: "Data normalisation", text: "Create a searchable romanised index." },
    ],
    faq: [
      { q: "How many characters are covered?", a: "About 3,500 common Han characters from Unicode Unihan. Anything outside that set is passed through and counted." },
      { q: "Does it handle polyphonic characters?", a: "No. Multi-reading characters get one common reading; there is no sentence-level disambiguation." },
      { q: "What does plain style do?", a: "It removes tone marks and writes ü as v, which is convenient for ASCII input methods." },
      { q: "Does it translate the meaning?", a: "No. It only romanises characters; it is not a dictionary or translator." },
      { q: "Is my text uploaded?", a: "No. Conversion uses a committed local table in your browser." },
    ],
    relatedTools: ["kana-romaji-converter", "korean-romanization", "chinese-text-converter", "ipa-keyboard", "unicode"],
  },

  "fancy-text-generator": {
    title: "Fancy Text Generator",
    desc: "Turn text into Unicode bold, italic and circled styles.",
    icon: "✨",
    category: CATEGORIES.text,
    seoTitle: "Fancy Text Generator — Free Online",
    seoDesc: "Turn text into Unicode bold, italic, circled and squared styles locally. No upload, no signup, no server — all styles are generated here. Font may vary.",
    seoKeywords: ["fancy text generator", "unicode bold text", "circled text generator", "italic unicode converter", "squared text maker", "free fancy font text", "browser text styler", "no upload text tool", "mathematical alphanumeric", "copy stylish text", "unicode text effects", "local text generator"],
    description:
      "<p>Convert letters and digits into several Unicode decorative styles: bold, italic, bold italic, script, double-struck, sans-serif, monospace, circled and squared. Each variant is shown on its own line with a label so you can copy the one you want.</p>" +
      "<p>These are real Unicode code points from the mathematical alphanumeric and enclosed alphanumeric blocks. They are not font files and not CSS — the appearance depends on whether the reader's device has fonts that cover those characters.</p>" +
      "<p>Screen readers may pronounce them oddly, and some platforms strip them. Use the output for short decorative labels rather than long-form content. Nothing is uploaded; the styles are generated in your browser.</p>",
    howToUse: [
      { heading: "Type short text", text: "Letters and numbers work best; punctuation stays unchanged." },
      { heading: "Generate styles", text: "All variants appear at once." },
      { heading: "Review on your device", text: "Some styles may render as boxes if fonts are missing." },
      { heading: "Copy one line", text: "Paste the styled text wherever it is supported." },
    ],
    useCases: [
      { title: "Social posts", text: "Make a short headline stand out." },
      { title: "Usernames", text: "Create a distinctive handle where Unicode is allowed." },
      { title: "Teaching Unicode", text: "Show how code points can resemble typography." },
    ],
    faq: [
      { q: "Is this a font conversion?", a: "No. It replaces characters with visually similar Unicode code points. No font file is involved." },
      { q: "Why do some styles show boxes?", a: "The device font may not cover those code points. Use the font glyph checker to confirm coverage." },
      { q: "Will screen readers read it correctly?", a: "Not always. Avoid these styles for important text or navigation labels." },
      { q: "Can I convert the result back?", a: "Not reliably: many different characters can map back to the same letter." },
      { q: "Is my text uploaded?", a: "No. Styles are generated locally in your browser." },
    ],
    relatedTools: ["unicode", "ascii-art", "image-to-ascii-art", "word-cloud-generator", "text-formatter", "case-converter"],
  },

  "kana-romaji-converter": {
    title: "Kana to Romaji Converter",
    desc: "Convert hiragana, katakana and romaji in both directions.",
    icon: "🗾",
    category: CATEGORIES.text,
    seoTitle: "Kana Romaji Converter — Free Online",
    seoDesc: "Convert hiragana, katakana and romaji with a rule table in your browser. No upload, no signup, no server — nothing leaves this tab. Rules only, no context.",
    seoKeywords: ["kana to romaji", "romaji to kana converter", "hiragana converter online", "katakana romaji tool", "free japanese transliterator", "gojoon table tool", "browser kana converter", "no upload japanese tool", "romaji to hiragana", "katakana output option", "japanese text converter", "local kana tool"],
    description:
      "<p>Convert Japanese hiragana or katakana to romaji, and romaji back to kana. A direction switch handles both paths, and romaji output can be switched to katakana instead of hiragana.</p>" +
      "<p>The rule table covers the common gojūon, voiced and half-voiced sets plus small combination kana such as きゃ and しゅ. A long vowel mark is approximated by repeating the previous vowel. Unknown characters are passed through rather than guessed.</p>" +
      "<p>Context is deliberately not modelled. The particle は is written ha and を is written wo here, even though both are pronounced differently in normal speech; the FAQ and the page say so. Everything runs in your browser with no upload.</p>",
    howToUse: [
      { heading: "Choose a direction", text: "Kana to romaji or romaji to kana." },
      { heading: "Paste text", text: "Hiragana, katakana or lowercase romaji." },
      { heading: "Set katakana output", text: "Only relevant for romaji → kana." },
      { heading: "Copy the result", text: "Download it as a text file if needed." },
    ],
    useCases: [
      { title: "Language study", text: "Check readings of common Japanese words." },
      { title: "Input fallback", text: "Turn romaji notes into kana text." },
      { title: "Data cleanup", text: "Normalise mixed-script Japanese fields." },
    ],
    faq: [
      { q: "Does it handle は as wa?", a: "No. The tool writes ha for は and wo for を — these are contextual particle exceptions, intentionally not applied." },
      { q: "Which kana are covered?", a: "Common gojūon, voiced, half-voiced and small combinations. Rare historical kana are not included." },
      { q: "How are long vowels handled?", a: "A ー is approximated by repeating the previous vowel; this is a rule, not phonological analysis." },
      { q: "Does it translate Japanese?", a: "No. It transliterates between writing systems only." },
      { q: "Is my text uploaded?", a: "No. Conversion happens locally in your browser." },
    ],
    relatedTools: ["kana-flashcard-generator", "chinese-to-pinyin", "korean-romanization", "ipa-keyboard", "nato-phonetic-alphabet-translator"],
  },

  "nato-phonetic-alphabet-translator": {
    title: "NATO Phonetic Alphabet",
    desc: "Spell words with NATO words or decode them back to text.",
    icon: "📻",
    category: CATEGORIES.text,
    seoTitle: "NATO Alphabet — Free Online Translator",
    seoDesc: "Spell words with NATO phonetic words or decode them back to text. Runs in your browser — no upload, no signup, no server, no lookup. A-Z and 0-9 words.",
    seoKeywords: ["nato phonetic alphabet", "nato alphabet translator", "spell words nato", "alfa bravo charlie tool", "phonetic alphabet decoder", "free nato converter", "browser spelling tool", "no upload translator", "military alphabet words", "nato numbers", "decode nato words", "local spelling converter"],
    description:
      "<p>Spell A–Z and 0–9 with the NATO phonetic alphabet, or decode a sequence of NATO words back into text. A full alphabet reference is included under the result, and you can choose whether punctuation and spaces are kept.</p>" +
      "<p>Decoding expects the official words exactly — Alfa, Juliett, X-ray and so on — and reports an unknown word with a readable error instead of silently skipping it. Only letters and digits are translated: punctuation is either preserved or dropped by choice.</p>" +
      "<p>Other military alphabets are not supported. This is a small table-based transformation that runs entirely in your browser; no lookup service is contacted and no text is uploaded.</p>",
    howToUse: [
      { heading: "Choose a direction", text: "Text → NATO or NATO → text." },
      { heading: "Enter letters or words", text: "Use official words when decoding." },
      { heading: "Set punctuation", text: "Keep or drop non-letter characters when encoding." },
      { heading: "Copy the result", text: "Download the text if needed." },
    ],
    useCases: [
      { title: "Spelling over the phone", text: "Make a confirmation code unambiguous." },
      { title: "Training", text: "Learn the NATO word list with instant feedback." },
      { title: "Decoding notes", text: "Read a message that was spelled out." },
    ],
    faq: [
      { q: "Does it support other alphabets?", a: "No. Only the NATO / ICAO word list is included." },
      { q: "Why is Alfa spelled with two f's?", a: "Juliett and Alfa use two letters to avoid ambiguity in the official list; the decoder accepts those exact words." },
      { q: "What happens to punctuation?", a: "You choose: it can be kept in place or dropped when encoding. Decoding ignores separators between words." },
      { q: "Does it handle lowercase?", a: "Encoding uppercases automatically; decoding is case-insensitive." },
      { q: "Is anything uploaded?", a: "No. The alphabet table is local and no network request is made." },
    ],
    relatedTools: ["morse-code", "kana-romaji-converter", "ipa-keyboard", "fancy-text-generator", "case-converter"],
  },

  "korean-romanization": {
    title: "Korean Romanization",
    desc: "Romanize Hangul with Revised Romanization rules.",
    icon: "🇰🇷",
    category: CATEGORIES.text,
    seoTitle: "Korean Romanization — Free Online",
    seoDesc: "Romanize Hangul with Revised Romanization rules and city-name exceptions. Runs in your browser — no upload, no signup, no server. Irregular names noted.",
    seoKeywords: ["korean romanization", "hangul to latin", "revised romanization tool", "romanize korean online", "hangul converter free", "korean transliteration", "browser korean tool", "no upload romanizer", "korean name romanization", "jamo decomposition", "local hangul converter", "korean text tool"],
    description:
      "<p>Romanise Hangul syllables using Revised Romanization. Each syllable is decomposed into initial consonant, vowel and optional final consonant, then mapped to Latin letters with the standard sound tables.</p>" +
      "<p>A small exception list covers common city names such as 서울 → seoul. Structured exceptions are applied to whole words, not to individual syllables, so ordinary words are not accidentally changed.</p>" +
      "<p>This is rule-based transliteration, not translation or pronunciation audio. Proper nouns with irregular readings outside the small list are not guaranteed, and mixed Hanja or old Hangul is not handled. Everything runs locally in your browser; nothing is uploaded.</p>",
    howToUse: [
      { heading: "Paste Hangul", text: "Modern Hangul syllables." },
      { heading: "Romanize", text: "Syllables are decomposed and mapped." },
      { heading: "Read the report", text: "Uncovered syllables are counted if any." },
      { heading: "Copy the result", text: "Download the romanised text." },
    ],
    useCases: [
      { title: "Language practice", text: "Check the Latin spelling of Hangul words." },
      { title: "Addresses", text: "Romanise a Korean address or place name." },
      { title: "Data entry", text: "Create a searchable Latin form of Korean text." },
    ],
    faq: [
      { q: "Is this official Revised Romanization?", a: "It follows the standard jamo mapping. Exceptions are limited to a handful of well-known place names and are listed in the generated table." },
      { q: "Will names always be correct?", a: "No. Family names and proper nouns have irregular readings; verify anything important against an authoritative source." },
      { q: "Does it handle Hanja?", a: "No. Chinese characters embedded in Korean text are passed through unchanged." },
      { q: "Does it translate meaning?", a: "No. It only converts writing systems." },
      { q: "Is my text uploaded?", a: "No. Romanisation happens in your browser." },
    ],
    relatedTools: ["kana-romaji-converter", "chinese-to-pinyin", "ipa-keyboard", "unicode"],
  },

  "ipa-keyboard": {
    title: "IPA Keyboard",
    desc: "Browse, search and copy common IPA symbols.",
    icon: "🔤",
    category: CATEGORIES.text,
    seoTitle: "IPA Keyboard — Free Online Symbols",
    seoDesc: "Search and copy common IPA symbols with a clickable keyboard in your browser. No upload, no signup, no server — local picker. Common IPA symbols.",
    seoKeywords: ["ipa keyboard", "ipa symbols online", "phonetic symbol picker", "ipa chart copy", "ipa vowel symbols", "free ipa tool", "browser ipa keyboard", "no upload symbol tool", "click ipa symbols", "phonetics transcription tool", "ipa consonant chart", "local symbol picker"],
    description:
      "<p>Browse a compact grid of common International Phonetic Alphabet symbols grouped by vowels, consonants, suprasegmentals and tones. Use the search box to narrow the list, click symbols to append them to your transcription, then copy or download the result.</p>" +
      "<p>The set is intentionally curated: it covers frequent symbols but not extIPA, every diacritic combination or every rare tone contour. A symbol that your device renders as a box is a font issue, not a missing character in the output.</p>" +
      "<p>The picker stores nothing and contacts no service — the transcription lives only in the textarea until you copy it. Use the font glyph checker from the related tools if a character does not display.</p>",
    howToUse: [
      { heading: "Search or browse", text: "Filter by symbol name or paste a known character." },
      { heading: "Click symbols", text: "Each click appends to the transcription box." },
      { heading: "Review", text: "Symbols stay in the order you selected them." },
      { heading: "Copy or download", text: "Take the transcription as text." },
    ],
    useCases: [
      { title: "Transcription practice", text: "Assemble IPA strings while studying." },
      { title: "Linguistic notes", text: "Insert symbols without hunting through a chart." },
      { title: "Teaching", text: "Demonstrate common vowel and consonant symbols." },
    ],
    faq: [
      { q: "Does it include every IPA symbol?", a: "No. It covers common vowels, consonants, suprasegmentals and tone marks, but not extIPA or all diacritic combinations." },
      { q: "Why is a symbol showing as a box?", a: "Your device font may not cover that code point. The copied character is still correct; check it with the font glyph checker." },
      { q: "Can I type a symbol directly?", a: "Yes — the filter searches symbols, and you can copy a character from another source into your own document; the picker itself composes by clicking." },
      { q: "Does it provide audio?", a: "No. This is a symbol picker, not a pronunciation synthesizer." },
      { q: "Is my transcription stored?", a: "No. It stays in this tab and is never uploaded." },
    ],
    relatedTools: ["kana-romaji-converter", "nato-phonetic-alphabet-translator", "chinese-to-pinyin", "font-glyph-checker", "unicode"],
  },

  "bibliography-converter": {
    title: "Bibliography Converter",
    desc: "Convert BibTeX, RIS and CSL JSON into APA or MLA text.",
    icon: "📖",
    category: CATEGORIES.text,
    seoTitle: "Bibliography Converter — Free Tool",
    seoDesc: "Convert BibTeX, RIS and CSL JSON into APA, MLA or Chicago-like text locally. Runs in your browser — no upload, no signup, no server. Common fields only.",
    seoKeywords: ["bibliography converter", "bibtex to apa", "ris to mla", "csl json formatter", "citation generator offline", "free bibliography tool", "browser reference converter", "no upload bibliography", "bibtex parser online", "chicago style formatter", "reference list converter", "local citation tool"],
    description:
      "<p>Paste BibTeX entries, RIS tags or CSL JSON and format them into simple APA-, MLA- or Chicago-like reference lines. The tool reads common fields — author, title, year, journal, volume, pages and DOI — and flags possible duplicate entries.</p>" +
      "<p>This is not a complete CSL processor. Nested TeX expressions, full author parsing rules and obscure fields are not interpreted, and the output is a readable approximation rather than a publication-ready bibliography.</p>" +
      "<p>No DOI or metadata lookup is performed: nothing is fetched and no external service is contacted. All parsing and formatting happen in your browser, and the pasted bibliography is never uploaded.</p>",
    howToUse: [
      { heading: "Pick the input format", text: "BibTeX, RIS or CSL JSON." },
      { heading: "Paste your references", text: "One or many entries." },
      { heading: "Choose a style", text: "APA-like, MLA-like or Chicago-like." },
      { heading: "Check the output", text: "Review duplicates and verify against the style manual." },
    ],
    useCases: [
      { title: "Draft bibliographies", text: "Get a quick human-readable reference list." },
      { title: "Format migration", text: "Move a bibliography between reference managers." },
      { title: "Duplicate spotting", text: "Find repeated titles in an exported list." },
    ],
    faq: [
      { q: "Is the output publication-ready?", a: "No. It is a rule-based approximation for common fields. Always check against the official style guide before submitting work." },
      { q: "Does it look up missing metadata?", a: "No. There are no network requests; missing fields stay blank or use n.d." },
      { q: "Which fields are read?", a: "Author, title, year, journal, volume, pages and DOI. Other fields are ignored." },
      { q: "Can it read Zotero databases?", a: "No. It accepts CSL JSON exports, BibTeX and RIS text only." },
      { q: "Is my bibliography uploaded?", a: "No. Parsing happens locally in your browser." },
    ],
    relatedTools: ["isbn-validator", "markdown", "content-studio", "flashcard-maker", "text-formatter"],
  },

  "kana-flashcard-generator": {
    title: "Kana Flashcard Generator",
    desc: "Make printable kana flashcards with optional romaji.",
    icon: "🗂️",
    category: CATEGORIES.text,
    seoTitle: "Kana Flashcards — Free Printable",
    seoDesc: "Make printable A4 kana flashcards with optional romaji and download the SVG. Runs in your browser — no upload, no signup, no server. Black and white cards.",
    seoKeywords: ["kana flashcards printable", "japanese flashcard generator", "hiragana flashcards", "katakana flashcard sheet", "free printable kana", "a4 flashcard maker", "browser flashcard tool", "no upload printable", "kana with romaji", "svg flashcards", "japanese study sheets", "local flashcard generator"],
    description:
      "<p>Choose one or more kana groups — clear sounds, voiced, half-voiced or combinations — and get a printable A4 SVG grid with cut lines. A switch controls whether romaji appears under each kana.</p>" +
      "<p>The sheet uses black outlines and plain text so it prints clearly in black and white. The shared sheet shell prints through a hidden iframe containing only the SVG, so site navigation never appears on paper, and also offers a direct SVG download.</p>" +
      "<p>Only the common kana in the built-in sets are included; there is no audio and no spaced-repetition logic. Rendering is local in your browser with no upload and no account.</p>",
    howToUse: [
      { heading: "Select kana groups", text: "Pick one or more rows from the options." },
      { heading: "Toggle romaji", text: "Turn it off for a pure kana drill." },
      { heading: "Print or download", text: "Print uses a clean iframe; SVG download is also available." },
      { heading: "Cut and study", text: "Cards are laid out on an A4 grid with cut lines." },
    ],
    useCases: [
      { title: "Japanese study", text: "Make a physical deck for gojūon practice." },
      { title: "Classrooms", text: "Print a set for a language lesson." },
      { title: "Self-testing", text: "Hide romaji and recall readings." },
    ],
    faq: [
      { q: "Does the deck include audio?", a: "No. It is a printable SVG sheet with kana and optional romaji only." },
      { q: "Which kana are covered?", a: "Common gojūon, voiced, half-voiced and the usual small combinations. Rare historical kana are not included." },
      { q: "Will printing include the website layout?", a: "No. The print button mounts a hidden iframe with only the SVG, so the page header and navigation are excluded." },
      { q: "Is the sheet colour-friendly?", a: "It uses black outlines and text, so it prints clearly in black and white." },
      { q: "Is anything uploaded?", a: "No. The SVG is generated locally and printable offline." },
    ],
    relatedTools: ["kana-romaji-converter", "flashcard-maker", "ipa-keyboard", "handwriting-worksheet", "quote-image-maker"],
  },

  "word-cloud-generator": {
    title: "Word Cloud Generator",
    desc: "Turn pasted text into a word cloud and download a PNG.",
    icon: "☁️",
    category: CATEGORIES.generator,
    seoTitle: "Word Cloud Generator — Free Online",
    seoDesc: "Turn pasted text into a word cloud and download a PNG image locally. No upload, no signup, no server — the layout is deterministic. PNG export included.",
    seoKeywords: ["word cloud generator", "text cloud maker", "word frequency cloud", "free word cloud", "browser word cloud", "no upload word cloud", "png word cloud export", "deterministic word layout", "text visualisation tool", "stopword word cloud", "chinese word cloud", "local text cloud"],
    description:
      "<p>Paste text, get word counts and see the most frequent terms arranged in a spiral word cloud on a canvas. The result can be exported as a PNG at the original or retina scale with the shared canvas shell.</p>" +
      "<p>A small English stop-word list removes common function words. Chinese text is not segmented automatically: switch to per-character mode if the text has no spaces, otherwise supply your own pre-segmented input.</p>" +
      "<p>The layout is a deterministic algorithm with a fixed seed, not AI: the same input always produces the same picture. Everything happens in your browser — the text is never uploaded, and the Network panel sees no request for your content.</p>",
    howToUse: [
      { heading: "Paste text", text: "Any length; only distinct terms are drawn." },
      { heading: "Choose tokenisation", text: "Words by spaces, or one Han character at a time." },
      { heading: "Review the canvas", text: "Size reflects frequency." },
      { heading: "Export PNG", text: "Choose 1× or 2× scale." },
    ],
    useCases: [
      { title: "Text exploration", text: "See which terms dominate a document." },
      { title: "Classroom activities", text: "Summarise repeated ideas visually." },
      { title: "Presentation art", text: "Create a quick visual from survey responses." },
    ],
    faq: [
      { q: "Is my text uploaded?", a: "No. Counting, layout and drawing all happen in your browser; there is no network request for the content." },
      { q: "Does it segment Chinese?", a: "No. Use the per-character option, or pre-segment the text yourself before pasting." },
      { q: "Why is the layout the same every time?", a: "It uses a seeded spiral algorithm on purpose: deterministic output is easier to reproduce and audit than random placement." },
      { q: "Can I change colours or fonts?", a: "Not in this version. The palette is fixed and the canvas uses the device's system font." },
      { q: "Does it count stop words?", a: "A small English stop-word list is skipped. Other languages need their own list." },
    ],
    relatedTools: ["unicode", "ascii-art", "image-to-ascii-art", "fancy-text-generator", "string-statistic", "find-popular", "photo-collage-maker"],
  },

};

export function getToolMeta(toolName: string): ToolMeta {
  return toolMeta[toolName] || { title: toolName, desc: "Utility tool", icon: "🔧", category: CATEGORIES.other };
}

/** Get all unique categories with tool counts */
export function getCategoryCounts(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const tool of Object.values(toolMeta)) {
    counts[tool.category] = (counts[tool.category] || 0) + 1;
  }
  return counts;
}

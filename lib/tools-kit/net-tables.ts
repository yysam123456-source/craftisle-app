/**
 * Small, curated lookup tables for the network family. Both tables are
 * intentionally short and factual: well-known ports plus the MIME types a
 * browser actually meets. Anything outside the table is reported as unknown
 * rather than guessed.
 */

export type PortEntry = { port: number; service: string; transport: "tcp" | "udp" | "tcp/udp"; note?: string };

export const PORTS: PortEntry[] = [
  { port: 20, service: "ftp-data", transport: "tcp", note: "FTP data channel (active mode)" },
  { port: 21, service: "ftp", transport: "tcp", note: "FTP control channel" },
  { port: 22, service: "ssh", transport: "tcp", note: "Secure Shell, also SFTP and git-over-ssh" },
  { port: 23, service: "telnet", transport: "tcp", note: "Unencrypted remote shell" },
  { port: 25, service: "smtp", transport: "tcp", note: "Mail transfer between servers" },
  { port: 53, service: "domain", transport: "tcp/udp", note: "DNS" },
  { port: 67, service: "dhcp-server", transport: "udp" },
  { port: 68, service: "dhcp-client", transport: "udp" },
  { port: 69, service: "tftp", transport: "udp" },
  { port: 80, service: "http", transport: "tcp", note: "Plain HTTP" },
  { port: 110, service: "pop3", transport: "tcp" },
  { port: 111, service: "rpcbind", transport: "tcp/udp" },
  { port: 119, service: "nntp", transport: "tcp" },
  { port: 123, service: "ntp", transport: "udp", note: "Clock sync" },
  { port: 135, service: "msrpc", transport: "tcp" },
  { port: 137, service: "netbios-ns", transport: "udp" },
  { port: 139, service: "netbios-ssn", transport: "tcp" },
  { port: 143, service: "imap", transport: "tcp" },
  { port: 161, service: "snmp", transport: "udp" },
  { port: 162, service: "snmptrap", transport: "udp" },
  { port: 179, service: "bgp", transport: "tcp" },
  { port: 389, service: "ldap", transport: "tcp" },
  { port: 443, service: "https", transport: "tcp", note: "HTTP over TLS" },
  { port: 445, service: "microsoft-ds", transport: "tcp", note: "SMB file sharing" },
  { port: 465, service: "submissions", transport: "tcp", note: "SMTP over implicit TLS" },
  { port: 500, service: "isakmp", transport: "udp", note: "IPsec key exchange" },
  { port: 514, service: "syslog", transport: "udp" },
  { port: 587, service: "submission", transport: "tcp", note: "SMTP with STARTTLS" },
  { port: 631, service: "ipp", transport: "tcp/udp", note: "Printing" },
  { port: 636, service: "ldaps", transport: "tcp" },
  { port: 853, service: "domain-s", transport: "tcp", note: "DNS over TLS" },
  { port: 873, service: "rsync", transport: "tcp" },
  { port: 993, service: "imaps", transport: "tcp" },
  { port: 995, service: "pop3s", transport: "tcp" },
  { port: 1080, service: "socks", transport: "tcp", note: "SOCKS proxy" },
  { port: 1194, service: "openvpn", transport: "udp" },
  { port: 1433, service: "ms-sql-s", transport: "tcp", note: "Microsoft SQL Server" },
  { port: 1521, service: "oracle", transport: "tcp" },
  { port: 1723, service: "pptp", transport: "tcp" },
  { port: 1883, service: "mqtt", transport: "tcp", note: "MQTT broker" },
  { port: 2049, service: "nfs", transport: "tcp/udp" },
  { port: 2375, service: "docker", transport: "tcp", note: "Docker daemon, unencrypted" },
  { port: 2376, service: "docker-s", transport: "tcp", note: "Docker daemon over TLS" },
  { port: 3000, service: "grafana/dev", transport: "tcp", note: "Common dev server port" },
  { port: 3306, service: "mysql", transport: "tcp" },
  { port: 3389, service: "ms-wbt-server", transport: "tcp", note: "Windows Remote Desktop" },
  { port: 5000, service: "upnp/dev", transport: "tcp", note: "UPnP or a dev server" },
  { port: 5432, service: "postgresql", transport: "tcp" },
  { port: 5672, service: "amqp", transport: "tcp", note: "RabbitMQ" },
  { port: 5900, service: "vnc", transport: "tcp" },
  { port: 6379, service: "redis", transport: "tcp" },
  { port: 6443, service: "kubernetes", transport: "tcp", note: "Kubernetes API server" },
  { port: 8080, service: "http-alt", transport: "tcp", note: "Alternate HTTP / proxy" },
  { port: 8443, service: "https-alt", transport: "tcp" },
  { port: 8883, service: "mqtt-tls", transport: "tcp" },
  { port: 9092, service: "kafka", transport: "tcp" },
  { port: 9200, service: "elasticsearch", transport: "tcp" },
  { port: 11211, service: "memcache", transport: "tcp/udp" },
  { port: 27017, service: "mongodb", transport: "tcp" },
];

export type MimeEntry = { type: string; extensions: string[]; note?: string };

export const MIMES: MimeEntry[] = [
  { type: "text/html", extensions: ["html", "htm"], note: "Web page" },
  { type: "text/css", extensions: ["css"] },
  { type: "text/plain", extensions: ["txt", "text", "log"] },
  { type: "text/csv", extensions: ["csv"] },
  { type: "text/markdown", extensions: ["md", "markdown"] },
  { type: "text/calendar", extensions: ["ics"] },
  { type: "text/vcard", extensions: ["vcf"] },
  { type: "text/xml", extensions: ["xml"] },
  { type: "application/json", extensions: ["json", "map"] },
  { type: "application/ld+json", extensions: ["jsonld"] },
  { type: "application/javascript", extensions: ["js", "mjs"] },
  { type: "application/pdf", extensions: ["pdf"] },
  { type: "application/zip", extensions: ["zip"] },
  { type: "application/gzip", extensions: ["gz", "tgz"] },
  { type: "application/x-tar", extensions: ["tar"] },
  { type: "application/x-7z-compressed", extensions: ["7z"] },
  { type: "application/vnd.rar", extensions: ["rar"] },
  { type: "application/x-bzip2", extensions: ["bz2"] },
  { type: "application/wasm", extensions: ["wasm"] },
  { type: "application/rtf", extensions: ["rtf"] },
  { type: "application/msword", extensions: ["doc"] },
  { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", extensions: ["docx"] },
  { type: "application/vnd.ms-excel", extensions: ["xls"] },
  { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", extensions: ["xlsx"] },
  { type: "application/vnd.openxmlformats-officedocument.presentationml.presentation", extensions: ["pptx"] },
  { type: "application/epub+zip", extensions: ["epub"] },
  { type: "application/x-ndjson", extensions: ["ndjson", "jsonl"] },
  { type: "application/atom+xml", extensions: ["atom"] },
  { type: "application/rss+xml", extensions: ["rss"] },
  { type: "application/geo+json", extensions: ["geojson"] },
  { type: "application/x-font-ttf", extensions: ["ttf"] },
  { type: "font/otf", extensions: ["otf"] },
  { type: "font/woff", extensions: ["woff"] },
  { type: "font/woff2", extensions: ["woff2"] },
  { type: "image/jpeg", extensions: ["jpg", "jpeg"], note: "Photo" },
  { type: "image/png", extensions: ["png"] },
  { type: "image/gif", extensions: ["gif"] },
  { type: "image/webp", extensions: ["webp"] },
  { type: "image/avif", extensions: ["avif"] },
  { type: "image/svg+xml", extensions: ["svg"] },
  { type: "image/bmp", extensions: ["bmp"] },
  { type: "image/tiff", extensions: ["tif", "tiff"] },
  { type: "image/x-icon", extensions: ["ico"] },
  { type: "image/heic", extensions: ["heic"] },
  { type: "audio/mpeg", extensions: ["mp3"] },
  { type: "audio/wav", extensions: ["wav"] },
  { type: "audio/ogg", extensions: ["ogg", "oga"] },
  { type: "audio/flac", extensions: ["flac"] },
  { type: "audio/aac", extensions: ["aac"] },
  { type: "audio/mp4", extensions: ["m4a"] },
  { type: "audio/webm", extensions: ["weba"] },
  { type: "video/mp4", extensions: ["mp4", "m4v"] },
  { type: "video/webm", extensions: ["webm"] },
  { type: "video/ogg", extensions: ["ogv"] },
  { type: "video/quicktime", extensions: ["mov"] },
  { type: "video/x-matroska", extensions: ["mkv"] },
  { type: "video/mp2t", extensions: ["ts"], note: "MPEG transport stream, not TypeScript" },
  { type: "video/x-msvideo", extensions: ["avi"] },
  { type: "multipart/form-data", extensions: [], note: "Created by browsers when a form uploads files" },
  { type: "application/x-www-form-urlencoded", extensions: [], note: "Default form encoding" },
  { type: "application/octet-stream", extensions: ["bin"], note: "Browsers fall back to this for unknown binary" },
];

/** Look up ports by number, service name or a case-insensitive partial match. */
export function findPorts(query: string): PortEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  if (/^\d{1,5}$/.test(q)) {
    const port = Number(q);
    return PORTS.filter((entry) => entry.port === port);
  }
  return PORTS.filter((entry) => entry.service === q || entry.service.includes(q));
}

/** Look up MIME types by extension (with or without dot) or by type string. */
export function findMimes(query: string): MimeEntry[] {
  const q = query.trim().toLowerCase().replace(/^\./, "");
  if (!q) return [];
  if (q.includes("/")) return MIMES.filter((entry) => entry.type === q);
  return MIMES.filter((entry) => entry.extensions.includes(q));
}

/** Reverse lookup: every extension registered for a type. */
export function extensionsFor(type: string): string[] {
  const hit = MIMES.find((entry) => entry.type === type.trim().toLowerCase());
  return hit ? hit.extensions : [];
}

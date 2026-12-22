"use client";

/** OpenSSH public-key fingerprints: type, size and SHA256 for each line. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { parseSshKeyList } from "@/lib/tools-kit/ssh-keys";

const SAMPLE = `ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl deploy@laptop`;

export default function SshPublicKeyFingerprintTool() {
  return (
    <DualTextShell
      inputLabel="Public key lines"
      outputLabel="Fingerprints"
      inputPlaceholder={"ssh-ed25519 AAAA… comment"}
      initialInput={SAMPLE}
      rows={12}
      runLabel="Fingerprint keys"
      downloadName="ssh-fingerprints.txt"
      onRun={(input) => parseSshKeyList(input)}
      footer={
        <p className="text-xs text-muted-foreground">
          The fingerprint is SHA-256 over the decoded key blob, base64 without padding — the same value
          ssh-keygen prints. Private keys are refused outright: nothing typed here should ever be one.
        </p>
      }
    />
  );
}

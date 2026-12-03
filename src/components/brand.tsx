import { Cube } from "@phosphor-icons/react/dist/ssr";

export function Brand() {
  return (
    <span className="brand">
      <span className="brand-icon">
        <Cube size={21} weight="duotone" />
      </span>
      <span>
        confere<span className="brand-accent">.ai</span>
      </span>
    </span>
  );
}

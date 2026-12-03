import Link from "next/link";
import { FolderOpen } from "@phosphor-icons/react/dist/ssr";
import type { ReactNode } from "react";
import { Button } from "./ui/button";

export function PageHeading({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="actions">{actions}</div>}
    </div>
  );
}

export function Empty({
  title = "Nenhum registro encontrado",
  description,
  href,
  action,
}: {
  title?: string;
  description?: string;
  href?: string;
  action?: string;
}) {
  return (
    <div className="empty card">
      <span className="empty-icon">
        <FolderOpen size={26} weight="duotone" />
      </span>
      <strong>{title}</strong>
      {description && <p>{description}</p>}
      {href && action && (
        <Button asChild variant="outline">
          <Link href={href}>{action}</Link>
        </Button>
      )}
    </div>
  );
}

export function Metrics({
  items,
}: {
  items: { label: string; value: ReactNode; color?: string }[];
}) {
  return (
    <div className="metrics">
      {items.map(({ label, value, color }) => (
        <div className="card metric" key={label} data-color={color}>
          <span>{label}</span>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}

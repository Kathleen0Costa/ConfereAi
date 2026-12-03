"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  SquaresFour,
  Package,
  MagnifyingGlass,
  ClipboardText,
  CubeTransparent,
  Users,
  Buildings,
  Door,
  ClockCounterClockwise,
  UploadSimple,
  DownloadSimple,
  ShieldCheck,
  Gear,
  List,
  SidebarSimple,
  SignOut,
} from "@phosphor-icons/react";
import { Brand } from "@/components/brand";
import { logout } from "@/features/auth/actions";

const groups = [
  {
    title: "Visão geral",
    items: [
      ["/dashboard", "Painel", SquaresFour],
      ["/patrimonio", "Patrimônio", Package],
      ["/consulta", "Consulta patrimonial", MagnifyingGlass],
      ["/inventarios", "Inventários", ClipboardText],
      ["/bens-nao-listados", "Bens fora da listagem", CubeTransparent],
    ],
  },
  {
    title: "Cadastros",
    items: [
      ["/servidores", "Servidores", Users],
      ["/complexos", "Complexos", Buildings],
      ["/salas", "Salas", Door],
    ],
  },
  {
    title: "Gestão",
    items: [
      ["/historico", "Histórico", ClockCounterClockwise],
      ["/importacoes", "Importações", UploadSimple],
      ["/exportacoes", "Exportações", DownloadSimple],
      ["/administracao/usuarios", "Usuários", Users],
      ["/administracao/auditoria", "Auditoria", ShieldCheck],
      ["/configuracoes", "Configurações", Gear],
    ],
  },
] as const;

export function Navigation({
  name,
  unit,
  children,
}: {
  name: string;
  unit: string;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const active = groups
    .flatMap((group) => [...group.items])
    .find(([href]) => pathname === href || pathname.startsWith(href + "/"));
  return (
    <div
      className={`shell ${collapsed ? "collapsed" : ""} ${open ? "menu-open" : ""}`}
    >
      {open && (
        <button
          className="backdrop"
          aria-label="Fechar menu"
          onClick={() => setOpen(false)}
        />
      )}
      <aside className="sidebar" id="main-menu">
        <div className="sidebar-head">
          <Link
            href="/dashboard"
            aria-label="ConfereAI — Painel"
            onClick={() => setOpen(false)}
          >
            <Brand />
          </Link>
          <button
            className="icon-button desktop-toggle"
            title={collapsed ? "Expandir menu" : "Recolher menu"}
            aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
            onClick={() => setCollapsed(!collapsed)}
          >
            <SidebarSimple size={20} />
          </button>
        </div>
        <nav aria-label="Navegação principal">
          {groups.map((group) => (
            <div className="nav-group" key={group.title}>
              <p>{group.title}</p>
              {group.items.map(([href, text, Icon]) => (
                <Link
                  key={href}
                  href={href}
                  title={text}
                  aria-current={active?.[0] === href ? "page" : undefined}
                  onClick={() => setOpen(false)}
                >
                  <Icon
                    size={19}
                    weight={active?.[0] === href ? "duotone" : "regular"}
                  />
                  <span>{text}</span>
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <form action={logout} className="signout">
          <button className="icon-button" aria-label="Sair" title="Sair">
            <SignOut size={20} />
          </button>
          <span>Sair</span>
        </form>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <button
            className="icon-button mobile-toggle"
            aria-label="Abrir menu"
            aria-expanded={open}
            aria-controls="main-menu"
            onClick={() => setOpen(!open)}
          >
            <List size={23} />
          </button>
          <span className="top-unit">{unit}</span>
          <div className="top-user">
            <span className="avatar">
              {name
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map((part) => part[0])
                .join("")
                .toUpperCase()}
            </span>
            <span>{name}</span>
          </div>
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}

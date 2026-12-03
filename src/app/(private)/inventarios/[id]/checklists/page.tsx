import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Empty, PageHeading } from "@/components/sections";
import { organize } from "@/features/inventory/organization-actions";
import { inventory } from "@/features/inventory/queries";
import { allPages } from "@/lib/data";
import { dateTime } from "@/lib/domain";
import { requireAdmin } from "@/lib/supabase/server";

export default async function Page({
  params,
}: PageProps<"/inventarios/[id]/checklists">) {
  const { id } = await params;
  const session = await inventory(id);
  const { db, unit } = await requireAdmin();
  const [lists, reminders, members] = await Promise.all([
    allPages((from, to) =>
      db
        .from("inventory_checklists")
        .select("*")
        .eq("inventory_session_id", id)
        .order("created_at")
        .order("id")
        .range(from, to),
    ),
    allPages((from, to) =>
      db
        .from("inventory_reminders")
        .select("*")
        .eq("inventory_session_id", id)
        .order("due_at")
        .order("id")
        .range(from, to),
    ),
    allPages((from, to) =>
      db
        .from("unit_memberships")
        .select("user_id,profiles!inner(full_name,active)")
        .eq("organizational_unit_id", unit.id)
        .eq("active", true)
        .eq("profiles.active", true)
        .order("id")
        .range(from, to),
    ),
  ]);
  const groups = lists.length
    ? await allPages((from, to) =>
        db
          .from("inventory_checklist_items")
          .select("*")
          .in(
            "checklist_id",
            lists.map((list) => list.id),
          )
          .order("position")
          .order("created_at")
          .order("id")
          .range(from, to),
      )
    : [];
  const edit = session.status !== "completed" && session.status !== "archived";
  const person = (id: string | null) =>
    members.find((item) => item.user_id === id)?.profiles.full_name;
  const assigned = (
    <label>
      Responsável
      <select name="assigned">
        <option value="">Equipe da unidade</option>
        {members.map((item) => (
          <option key={item.user_id} value={item.user_id}>
            {item.profiles.full_name}
          </option>
        ))}
      </select>
    </label>
  );
  const title = (
    <label>
      Título
      <input name="title" required maxLength={180} />
    </label>
  );
  const description = (
    <label>
      Descrição
      <input name="description" maxLength={1500} />
    </label>
  );
  const now = new Date().getTime();
  const deadline = (date: string | null) =>
    date
      ? `${dateTime(date)}${new Date(date).getTime() < now ? " · Vencido" : new Date(date).getTime() - now < 3 * 86400000 ? " · Prazo próximo" : ""}`
      : "";
  return (
    <>
      <Link className="text-link" href={`/inventarios/${id}`}>
        {session.title}
      </Link>
      <PageHeading
        title="Checklists e lembretes"
        description="Acompanhe as tarefas e os prazos da equipe."
      />
      {edit && (
        <div className="two-cols">
          <ActionForm
            action={organize.bind(null, id, "checklist")}
            className="card stack"
            label="Criar checklist"
          >
            <h2>Novo checklist</h2>
            {title}
            {description}
          </ActionForm>
          <ActionForm
            action={organize.bind(null, id, "reminder")}
            className="card stack"
            label="Criar lembrete"
          >
            <h2>Novo lembrete</h2>
            <div className="form-grid">
              {title}
              <label>
                Vencimento
                <input name="due" type="date" required />
              </label>
              {assigned}
              <label>
                Prioridade
                <select name="priority" defaultValue="normal">
                  <option value="low">Baixa</option>
                  <option value="normal">Normal</option>
                  <option value="high">Alta</option>
                </select>
              </label>
            </div>
            {description}
          </ActionForm>
        </div>
      )}
      <h2>Checklists</h2>
      {lists.length ? (
        lists.map((list) => {
          const tasks = groups.filter((item) => item.checklist_id === list.id);
          return (
            <section className="card stack" key={list.id}>
              <div className="page-heading">
                <h3>{list.title}</h3>
                <span className="badge">
                  {tasks.filter((task) => task.completed).length} /{" "}
                  {tasks.length} concluídas
                </span>
              </div>
              {list.description && <p className="muted">{list.description}</p>}
              <progress
                className="progress"
                value={tasks.filter((task) => task.completed).length}
                max={tasks.length || 1}
                aria-label="Progresso do checklist"
              />
              {tasks.length > 0 && (
                <ul className="record-list">
                  {tasks.map((task) => (
                    <li key={task.id}>
                      <div>
                        <strong>{task.title}</strong>
                        <p className="muted small">
                          {[
                            task.description,
                            person(task.assigned_user_id),
                            task.completed
                              ? "Concluída"
                              : deadline(task.due_at),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                      {edit && (
                        <ActionForm
                          compact
                          action={organize.bind(null, id, "toggle")}
                          label={
                            task.completed
                              ? "Reabrir tarefa"
                              : "Concluir tarefa"
                          }
                        >
                          <input type="hidden" name="id" value={task.id} />
                          <input
                            type="hidden"
                            name="checklist"
                            value={list.id}
                          />
                          <input
                            type="hidden"
                            name="done"
                            value={task.completed ? "0" : "1"}
                          />
                        </ActionForm>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {edit && (
                <details>
                  <summary>Adicionar tarefa</summary>
                  <ActionForm
                    action={organize.bind(null, id, "task")}
                    label="Adicionar tarefa"
                  >
                    <input type="hidden" name="checklist" value={list.id} />
                    <div className="form-grid">
                      {title}
                      {assigned}
                      <label>
                        Vencimento
                        <input name="due" type="date" />
                      </label>
                    </div>
                    {description}
                  </ActionForm>
                </details>
              )}
            </section>
          );
        })
      ) : (
        <Empty title="Nenhum checklist cadastrado" />
      )}
      <h2>Lembretes</h2>
      {reminders.length ? (
        <section className="card">
          <ul className="record-list">
            {reminders.map((reminder) => (
              <li key={reminder.id}>
                <div>
                  <strong>{reminder.title}</strong>{" "}
                  <span className="badge">
                    {
                      { low: "Baixa", normal: "Normal", high: "Alta" }[
                        reminder.priority
                      ]
                    }
                  </span>
                  <p className="muted small">
                    {[
                      reminder.description,
                      person(reminder.assigned_user_id),
                      reminder.completed_at
                        ? "Concluído"
                        : deadline(reminder.due_at),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                {edit && (
                  <ActionForm
                    compact
                    action={organize.bind(null, id, "resolve")}
                    label={
                      reminder.completed_at
                        ? "Reabrir lembrete"
                        : "Concluir lembrete"
                    }
                  >
                    <input type="hidden" name="id" value={reminder.id} />
                    <input
                      type="hidden"
                      name="done"
                      value={reminder.completed_at ? "0" : "1"}
                    />
                  </ActionForm>
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <Empty title="Nenhum lembrete cadastrado" />
      )}
    </>
  );
}

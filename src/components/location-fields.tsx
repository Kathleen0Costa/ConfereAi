"use client";

import { useState } from "react";
import type { Locations } from "@/lib/data";

export type LocationValue = { complex: string; room: string; employee: string };

export function LocationFields({
  choices,
  initial,
  required = true,
}: {
  choices: Locations;
  initial?: LocationValue;
  required?: boolean;
}) {
  const [value, setValue] = useState(
    initial ?? {
      complex: required
        ? choices.complexes.find((item) => item.is_default && item.active)
            ?.id || ""
        : "",
      room: "",
      employee: "",
    },
  );
  const [personSearch, setPersonSearch] = useState("");
  const rooms = choices.rooms.filter(
    (item) =>
      item.complex_id === value.complex &&
      (item.active || item.id === value.room),
  );
  const employees = choices.employees.filter(
    (item) =>
      item.room_id === value.room &&
      (item.active || item.id === value.employee),
  );
  const matching = employees.filter(
    (item) =>
      item.id === value.employee ||
      item.full_name
        .toLocaleLowerCase("pt-BR")
        .includes(personSearch.trim().toLocaleLowerCase("pt-BR")),
  );
  return (
    <div className="form-grid">
      <label>
        Complexo
        <select
          name="complex"
          required={required}
          value={value.complex}
          onChange={(event) => {
            setValue({ complex: event.target.value, room: "", employee: "" });
            setPersonSearch("");
          }}
        >
          <option value="">Selecione</option>
          {choices.complexes
            .filter((item) => item.active || item.id === value.complex)
            .map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
                {item.active ? "" : " (inativo)"}
              </option>
            ))}
        </select>
      </label>
      <label>
        Sala
        <select
          name="room"
          disabled={!value.complex}
          value={value.room}
          onChange={(event) => {
            setValue({ ...value, room: event.target.value, employee: "" });
            setPersonSearch("");
          }}
        >
          <option value="">Sem sala</option>
          {rooms.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
              {item.active ? "" : " (inativa)"}
            </option>
          ))}
        </select>
      </label>
      <div className="stack">
        <label>
          Corresponsável
          <select
            name="employee"
            disabled={!value.room}
            value={value.employee}
            onChange={(event) =>
              setValue({ ...value, employee: event.target.value })
            }
          >
            <option value="">Sem corresponsável</option>
            {matching.map((item) => (
              <option key={item.id} value={item.id}>
                {item.full_name}
                {item.active ? "" : " (inativo)"}
              </option>
            ))}
          </select>
        </label>
        {employees.length > 6 && (
          <label>
            Filtrar corresponsáveis
            <input
              type="search"
              value={personSearch}
              onChange={(event) => setPersonSearch(event.target.value)}
            />
          </label>
        )}
      </div>
    </div>
  );
}

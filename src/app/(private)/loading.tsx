export default function Loading() {
  return (
    <div className="stack" role="status" aria-label="Carregando">
      <div className="skeleton" style={{ width: "40%", height: "3rem" }} />
      <div className="skeleton" style={{ height: "12rem" }} />
      <div className="skeleton" style={{ height: "16rem" }} />
    </div>
  );
}

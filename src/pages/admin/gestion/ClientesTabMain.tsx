import DirectorioClientes from "./clientes/DirectorioClientes";

export default function ClientesTab() {
  return (
    <div className="flex flex-col animate-in fade-in duration-300 lg:h-full min-h-0 flex-1">
      <DirectorioClientes />
    </div>
  );
}

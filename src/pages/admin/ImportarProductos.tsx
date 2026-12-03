import { useState, useRef } from "react";
import {
  CloudUpload,
  CheckCircle,
  X,
  Loader2,
  AlertTriangle,
  FileSpreadsheet,
} from "lucide-react";
import { read, utils } from "xlsx";
import { api, ProductoInput } from "../../api/tauri";

interface ProductoPreview {
  codigo: string;
  nombre: string;
  precio: number;
  unidad: string;
}

export default function ImportarProductos() {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const [previsualizacion, setPrevisualizacion] = useState<ProductoPreview[]>(
    [],
  );
  const [datosProcesados, setDatosProcesados] = useState<ProductoInput[]>([]);
  const [procesandoArchivo, setProcesandoArchivo] = useState(false);
  const [importando, setImportando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const resetFileInput = () => {
    if (inputRef.current) inputRef.current.value = "";
  };

  const processFile = async (file: File) => {
    setProcesandoArchivo(true);
    setError(null);
    setStats(null);
    try {
      const buffer = await file.arrayBuffer();
      const workbook = read(buffer);
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const rows: any[] = utils.sheet_to_json(sheet, { header: 1 });

      if (rows.length < 2)
        throw new Error("El archivo está vacío o no tiene formato válido.");

      // 1. Find Header Row
      let headerRowIndex = -1;
      let colMap: Record<string, number> = {};

      for (let i = 0; i < Math.min(rows.length, 20); i++) {
        const row = rows[i] as any[];
        const rowStr = row.map((c) => String(c).toLowerCase().trim());

        // Check if this row contains "codigo" and "descripcion"
        if (
          rowStr.some((c) => c.includes("codigo") || c.includes("código")) &&
          rowStr.some(
            (c) =>
              c.includes("descripcion") ||
              c.includes("descripción") ||
              c.includes("nombre"),
          )
        ) {
          headerRowIndex = i;
          // Build Map
          row.forEach((col: any, idx: number) => {
            const val = String(col).toLowerCase().trim();
            colMap[val] = idx;
          });
          break;
        }
      }

      if (headerRowIndex === -1) {
        throw new Error(
          "No se encontraron las columnas requeridas (Clave, Descripción...). Verifique el formato.",
        );
      }

      // Helper to find index by variations
      const getIdx = (variations: string[]) => {
        for (const v of variations) {
          // Exact match or partial? Let's try exact first then partial
          const found = Object.keys(colMap).find(
            (k) => k === v || k.includes(v),
          );
          if (found) return colMap[found];
        }
        return -1;
      };

      // IMPORTANTE: El Excel TRUPER tiene:
      // - "código" (primera columna) = codigo_interno en BD
      // - "ean" = codigo_barras en BD
      // - "clave" = NO se usa
      const idxCodigoInterno = getIdx(["código", "codigo"]);
      const idxDesc = getIdx(["descripción", "descripcion", "nombre"]);
      const idxEan = getIdx(["ean"]);
      const idxMarca = getIdx(["marca"]);
      const idxUnidad = getIdx(["unidad", "medida"]);

      // Prices (Truper specific columns usually)
      // FIX: Removed generic "precio" from PCompra to avoid matching "precio publico"
      const idxPCompra = getIdx([
        "precio distribuidor sin iva",
        "precio distribuidor",
        "precio compra",
        "costo",
        "distribuidor",
      ]);
      const idxPVenta = getIdx([
        "precio publico con iva",
        "precio público con iva",
        "precio venta",
        "publico",
        "público",
        "precio", // Generic "precio" usually implies Sale Price in this context
      ]);
      const idxPMayoreo = getIdx(["precio mayoreo con iva", "mayoreo"]);
      const idxPDistribuidor = getIdx([
        "precio distribuidor con iva",
        // "distribuidor", // Removed to avoid ambiguity with PCompra
      ]);

      if (idxCodigoInterno === -1 || idxDesc === -1) {
        throw new Error(
          "Faltan columnas obligatorias: Código (primera columna) y Descripción.",
        );
      }

      const processedData: ProductoInput[] = [];
      const previews: ProductoPreview[] = [];

      // Find 'FERRETERIA' category ID
      const catsRes = await api.obtenerCategorias();
      let ferreteriaId = 1; // Default
      if (catsRes.success && catsRes.data) {
        const cat = catsRes.data.find(
          (c) =>
            c.nombre.toUpperCase() === "FERRETERIA" ||
            c.nombre.toUpperCase() === "FERRETERÍA",
        );
        if (cat) {
          ferreteriaId = cat.id;
        } else {
          // Create it? Logic implies we should. For now let's try to assume it exists or use first one.
          // In real implementation we'd call api.crearCategoria('FERRETERIA').
          const newCat = await api.crearCategoria("FERRETERIA");
          if (newCat.success && newCat.data) ferreteriaId = newCat.data;
        }
      }

      const cleanPrice = (val: any) => {
        if (!val) return 0;
        if (typeof val === "number") return val;
        return parseFloat(String(val).replace(/[$,]/g, "")) || 0;
      };

      const getMedida = (val: any) => {
        const v = String(val || "").toLowerCase();
        if (v.includes("metro")) return "METRO";
        if (v.includes("kilo") || v.includes("kg")) return "KILO";
        if (v.includes("rollo")) return "ROLLO";
        if (v.includes("set")) return "SET";
        if (v.includes("juego")) return "JUEGO";
        if (v.includes("litro")) return "LITRO";
        if (v.includes("galon")) return "GALON";
        if (v.includes("caja")) return "CAJA";
        if (v.includes("tramo")) return "TRAMO";
        return "UNIDAD";
      };

      for (let i = headerRowIndex + 1; i < rows.length; i++) {
        const row = rows[i] as any[];
        if (!row || row.length === 0) continue;

        const codigoInterno = String(row[idxCodigoInterno] || "").trim();
        const nombre = String(row[idxDesc] || "").trim();

        if (!codigoInterno || !nombre) continue;

        // EAN logic: normalizar números/decimales (.0) o notación científica de Excel
        let codigoBarras = "";
        if (idxEan !== -1) {
          const rawVal = row[idxEan];
          let rawEan = "";
          if (typeof rawVal === "number" && Number.isFinite(rawVal)) {
            rawEan = Math.round(rawVal).toString();
          } else {
            rawEan = String(rawVal ?? "").trim().replace(/\.0+$/, "");
          }
          if (/^\d{8,14}$/.test(rawEan)) codigoBarras = rawEan;
        }

        const precioCompra = cleanPrice(
          idxPCompra !== -1 ? row[idxPCompra] : 0,
        );
        const precioVenta = cleanPrice(idxPVenta !== -1 ? row[idxPVenta] : 0);
        const precioMayoreo =
          idxPMayoreo !== -1 ? cleanPrice(row[idxPMayoreo]) : undefined;
        const precioDistribuidor =
          idxPDistribuidor !== -1
            ? cleanPrice(row[idxPDistribuidor])
            : undefined;
        const marca =
          idxMarca !== -1
            ? String(row[idxMarca] || "TRUPER").toUpperCase()
            : "TRUPER";
        const unidad = idxUnidad !== -1 ? getMedida(row[idxUnidad]) : "UNIDAD";

        const prod: ProductoInput = {
          codigo_barras: codigoBarras || undefined,
          codigo_interno: codigoInterno,
          nombre: nombre,
          descripcion: nombre, // Use name as description default
          marca: marca || "TRUPER",
          proveedor: "TRUPER",
          tipo_medida: unidad,
          categoria_id: ferreteriaId,
          precio_compra: precioCompra,
          precio_venta: precioVenta,
          precio_mayoreo: precioMayoreo,
          precio_distribuidor: precioDistribuidor,
          facturable: true,
          stock: 0, // New products default to 0 stock
          precio_compra_incluye_iva: false, // Importados sin IVA por default
        };

        processedData.push(prod);
        if (previews.length < 5) {
          previews.push({
            codigo: codigoInterno,
            nombre,
            precio: precioVenta,
            unidad,
          });
        }
      }

      setDatosProcesados(processedData);
      setPrevisualizacion(previews);
      setError(null);
      setStats(null);
    } catch (err: any) {
      setError(err.message || "Error al procesar el archivo.");
      setPrevisualizacion([]);
      setDatosProcesados([]);
    } finally {
      setProcesandoArchivo(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setArrastrando(false);
    const file = e.dataTransfer.files[0];
    const lowerName = file?.name.toLowerCase() ?? "";
    if (file && (lowerName.endsWith(".xlsx") || lowerName.endsWith(".xls"))) {
      setArchivo(file);
      processFile(file);
    } else {
      setError("Por favor sube un archivo Excel válido (xlsx, xls)");
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setArchivo(file);
      processFile(file);
    }
    resetFileInput();
  };

  const handleImportar = async () => {
    if (datosProcesados.length === 0) return;

    setImportando(true);
    setError(null);
    try {
      const response = await api.importarProductosTruper(datosProcesados);

      if (response.success) {
        setStats(response.message);
        setArchivo(null);
        setPrevisualizacion([]);
        setDatosProcesados([]);
        resetFileInput();
      } else {
        setError(response.message);
      }
    } catch (err: any) {
      setError("Error de comunicación: " + err.message);
    } finally {
      setImportando(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto custom-scrollbar space-y-4 xl:space-y-5">
      {stats && (
        <div className="bg-emerald-500/12 text-emerald-300 p-4 rounded-2xl border border-emerald-500/30 flex items-center gap-3">
          <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
          <p className="text-sm font-semibold">{stats}</p>
        </div>
      )}

      {error && (
        <div className="bg-rose-500/12 text-rose-300 p-4 rounded-2xl border border-rose-500/30 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
          <p className="text-sm font-semibold">{error}</p>
        </div>
      )}

      {/* Upload Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setArrastrando(true);
        }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`
          border-2 border-dashed rounded-2xl p-6 md:p-8 xl:p-10 text-center cursor-pointer transition-all duration-200
          ${arrastrando
            ? "border-violet-500 bg-violet-500/10"
            : archivo
              ? "border-emerald-500/50 bg-emerald-500/10"
              : "border-white/15 hover:border-violet-500/50 bg-[#0E0E15] hover:bg-[#14141E]/60"
          }
        `}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls"
          onChange={handleFileSelect}
          className="hidden"
        />

        {procesandoArchivo ? (
          <div className="space-y-3 py-2">
            <div className="w-12 h-12 md:w-14 md:h-14 mx-auto bg-violet-500/15 border border-violet-500/30 rounded-2xl flex items-center justify-center">
              <Loader2 className="w-6 h-6 md:w-7 md:h-7 text-violet-400 animate-spin" />
            </div>
            <p className="text-sm md:text-base font-bold text-white">
              Analizando archivo Excel...
            </p>
            <p className="text-xs text-slate-400">
              Detectando columnas, códigos y precios
            </p>
          </div>
        ) : archivo ? (
          <div className="space-y-3">
            <div className="w-12 h-12 md:w-14 md:h-14 mx-auto bg-emerald-500/15 border border-emerald-500/30 rounded-2xl flex items-center justify-center">
              <CheckCircle className="w-6 h-6 md:w-7 md:h-7 text-emerald-400" />
            </div>
            <p className="text-sm md:text-base font-bold text-white">
              {archivo.name}
            </p>
            <p className="text-xs text-slate-400">
              {(archivo.size / 1024).toFixed(1)} KB —{" "}
              <span className="text-emerald-400 font-semibold">
                {datosProcesados.length.toLocaleString()} productos detectados
              </span>
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setArchivo(null);
                setPrevisualizacion([]);
                setDatosProcesados([]);
                setError(null);
                setStats(null);
                resetFileInput();
              }}
              className="px-3 py-1.5 rounded-xl bg-rose-500/12 hover:bg-rose-500/20 border border-rose-500/30 text-xs text-rose-400 hover:text-rose-300 font-bold inline-flex items-center gap-1.5 mx-auto transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              Cancelar archivo
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="w-12 h-12 md:w-14 md:h-14 mx-auto bg-violet-500/15 border border-violet-500/30 rounded-2xl flex items-center justify-center">
              <CloudUpload className="w-6 h-6 md:w-7 md:h-7 text-violet-400" />
            </div>
            <p className="text-sm md:text-base font-bold text-white">
              {arrastrando
                ? "Suelta el archivo aquí"
                : "Arrastra tu archivo Excel de Truper aquí"}
            </p>
            <p className="text-xs text-slate-400">
              o haz clic para seleccionar formato <span className="text-violet-300 font-mono">.xlsx</span> / <span className="text-violet-300 font-mono">.xls</span>
            </p>
          </div>
        )}
      </div>

      {/* Format Info */}
      <div className="bg-[#0E0E15] rounded-2xl border border-white/[0.08] p-4 xl:p-5">
        <div className="flex items-center gap-2 mb-3.5">
          <FileSpreadsheet className="w-4 h-4 text-violet-400" />
          <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
            Columnas Excel TRUPER
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            {
              col: "Código",
              example: "100048",
              desc: "1ra columna → Código Interno",
              badge: "bg-amber-500/12 border-amber-500/30 text-amber-300",
            },
            {
              col: "Descripción",
              example: "Llave ajustable MM00",
              desc: "Nombre del producto",
              badge: "bg-violet-500/15 border-violet-500/30 text-violet-300",
            },
            {
              col: "EAN",
              example: "7506240601234",
              desc: "Código de barras",
              badge: "bg-sky-500/12 border-sky-500/30 text-sky-300",
            },
            {
              col: "Precio",
              example: "$585.00",
              desc: "Precio de venta público",
              badge: "bg-emerald-500/12 border-emerald-500/30 text-emerald-300",
            },
          ].map((item) => (
            <div
              key={item.col}
              className="bg-[#14141E] border border-white/[0.06] rounded-xl p-3.5 flex flex-col gap-1.5"
            >
              <span
                className={`self-start px-2 py-0.5 rounded-md border text-[11px] font-bold ${item.badge}`}
              >
                {item.col}
              </span>
              <p className="text-xs text-white font-mono font-semibold mt-0.5">
                {item.example}
              </p>
              <p className="text-[11px] text-slate-500">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Preview Table */}
      {previsualizacion.length > 0 && (
        <div className="bg-[#0E0E15] rounded-2xl border border-white/[0.08] overflow-hidden flex flex-col">
          <div className="px-4 xl:px-5 py-3.5 border-b border-white/[0.08] bg-[#0A0A10] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-white">
                Previsualización de Catálogo
              </h3>
              <p className="text-xs text-slate-400">
                Mostrando primeros{" "}
                <span className="text-white font-semibold">{previsualizacion.length}</span> de{" "}
                <span className="text-violet-300 font-semibold">{datosProcesados.length.toLocaleString()}</span> productos
              </p>
            </div>
            <button
              onClick={handleImportar}
              disabled={importando}
              className="flex items-center justify-center gap-2 px-5 py-2.5 bg-violet-600 hover:bg-violet-500 active:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed text-white border border-violet-400/30 text-xs xl:text-sm font-bold rounded-xl transition-all shadow-sm"
            >
              {importando ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Procesando Importación...
                </>
              ) : (
                <>
                  <CloudUpload className="w-4 h-4" />
                  Confirmar e Importar
                </>
              )}
            </button>
          </div>
          <div className="overflow-x-auto max-h-80 overflow-y-auto custom-scrollbar">
            <table className="w-full min-w-[500px]">
              <thead className="bg-[#0A0A10] sticky top-0 z-10 border-b border-white/[0.08]">
                <tr>
                  <th className="text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider px-4 py-3">
                    Código (Clave)
                  </th>
                  <th className="text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider px-4 py-3">
                    Nombre
                  </th>
                  <th className="text-right text-[10px] font-bold text-slate-400 uppercase tracking-wider px-4 py-3">
                    Precio Venta
                  </th>
                  <th className="text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider px-4 py-3">
                    Unidad
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {previsualizacion.map((prod, idx) => (
                  <tr
                    key={idx}
                    className="hover:bg-white/[0.04] transition-colors"
                  >
                    <td className="px-4 py-3 text-xs text-amber-400 font-mono font-bold whitespace-nowrap">
                      {prod.codigo}
                    </td>
                    <td className="px-4 py-3 text-xs xl:text-sm text-white font-medium">
                      {prod.nombre}
                    </td>
                    <td className="px-4 py-3 text-right text-xs xl:text-sm text-emerald-400 font-bold tabular-nums whitespace-nowrap">
                      ${prod.precio.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-md bg-[#14141E] border border-white/[0.08] text-slate-300 text-xs font-medium">
                        {prod.unidad}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

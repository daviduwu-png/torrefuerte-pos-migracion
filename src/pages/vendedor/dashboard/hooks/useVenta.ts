import { useCallback } from "react";
import { api, TicketInput, ItemCarrito } from "../../../../api/tauri";
import { StyledSwal as Swal } from "../../../../utils/swal";
import { CarritoItem, MetodoPago } from "../types";

interface UseVentaOptions {
    carrito: CarritoItem[];
    metodoPago: MetodoPago;
    dineroRecibido: string;
    calcularTotal: () => number;
    onVentaExitosa: () => void;
    focusSearch: () => void;
}

interface UseVentaReturn {
    procesarVenta: () => Promise<void>;
}

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

export function useVenta({
    carrito,
    metodoPago,
    dineroRecibido,
    calcularTotal,
    onVentaExitosa,
    focusSearch,
}: UseVentaOptions): UseVentaReturn {
    const procesarVenta = useCallback(async () => {
        if (carrito.length === 0) return;

        const total = Math.round(calcularTotal() * 100) / 100;
        const recibido = Math.round((parseFloat(dineroRecibido) || 0) * 100) / 100;
        const cambio =
            metodoPago === "Efectivo"
                ? Math.max(0, Math.round((recibido - total) * 100) / 100)
                : 0;

        // Validar pago insuficiente con tolerancia de centavos
        if (metodoPago === "Efectivo" && recibido + 0.005 < total) {
            await Swal.fire({
                icon: "warning",
                title: "Pago insuficiente",
                html: `
          <div style="display: flex; flex-direction: column; gap: 10px; align-items: center;">
            <div style="background: rgba(255,255,255,0.04); padding: 14px; border-radius: 12px; width: 100%; display: flex; justify-content: space-between; align-items: center; border: 1px solid rgba(255,255,255,0.08);">
               <span style="color: #94a3b8; font-size: 0.9em;">Total a pagar:</span>
               <span style="font-size: 1.2em; font-weight: 800; color: #fff;">$${total.toFixed(2)}</span>
            </div>
            <div style="background: rgba(255,255,255,0.03); padding: 14px; border-radius: 12px; width: 100%; display: flex; justify-content: space-between; align-items: center; border: 1px solid rgba(255,255,255,0.06);">
               <span style="color: #94a3b8; font-size: 0.9em;">Recibido:</span>
               <span style="font-size: 1.2em; font-weight: 700; color: #cbd5e1;">$${recibido.toFixed(2)}</span>
            </div>
            <div style="margin-top: 4px;">
               <p style="margin: 0; font-size: 0.85em; color: #fda4af;">Faltan para completar:</p>
               <p style="margin: 2px 0 0 0; font-size: 1.45em; font-weight: 800; color: #fb7185;">$${(total - recibido).toFixed(2)}</p>
            </div>
          </div>
        `,
                confirmButtonColor: "#7c3aed",
                confirmButtonText: "Corregir monto",
                allowEnterKey: false,
                stopKeydownPropagation: true,
            });
            return;
        }

        try {
            const items: ItemCarrito[] = carrito.map((c) => ({
                id: c.producto.id,
                cantidad: c.cantidad,
                precio_venta: c.producto.precio_venta,
            }));

            const ticketInput: TicketInput = {
                productos: items,
                total,
                metodo_pago: metodoPago,
                dinero_recibido: metodoPago === "Efectivo" ? recibido : total,
                cambio,
            };

            const res = await api.generarTicket(ticketInput);

            if (res.success && res.data) {
                let printErrorMsg = "";
                try {
                    const printRes = await api.imprimirTicket(res.data.id, undefined, true);
                    if (!printRes.success) printErrorMsg = printRes.message;
                } catch {
                    printErrorMsg = "Error de comunicación con impresora";
                }

                if (printErrorMsg) {
                    await Swal.fire({
                        icon: "warning",
                        title: "Venta registrada (Sin Impresión)",
                        html: `
              <div style="text-align: center;">
                  <div style="background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08); padding: 14px; border-radius: 12px; margin-bottom: 12px;">
                    <p style="margin:0; color: #94a3b8; font-size: 0.9em;">Cambio a entregar:</p>
                    <p style="margin:4px 0 0 0; font-size: 1.8em; font-weight: 800; color: #34d399;">$${cambio.toFixed(2)}</p>
                  </div>
                  <div style="background: rgba(244,63,94,0.12); padding: 10px; border-radius: 10px; border: 1px solid rgba(244,63,94,0.3);">
                    <p style="margin:0; color: #fda4af; font-size: 0.85em;">Aviso de impresora: ${escapeHtml(printErrorMsg)}</p>
                  </div>
              </div>
            `,
                        confirmButtonText: "Aceptar",
                        confirmButtonColor: "#7c3aed",
                        allowOutsideClick: false,
                        didOpen: () => {
                            const confirmBtn = Swal.getConfirmButton();
                            if (confirmBtn) confirmBtn.focus();
                            const popup = Swal.getPopup();
                            if (popup) popup.onkeydown = (e) => { if (e.key === "Enter") Swal.clickConfirm(); };
                        },
                    });
                } else {
                    await Swal.fire({
                        icon: "success",
                        title: "¡Venta Completada!",
                        html: `
              <div style="display: flex; flex-direction: column; align-items: center; gap: 10px;">
                  <div style="background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08); padding: 16px; border-radius: 12px; width: 100%;">
                      <p style="margin: 0; font-size: 0.9em; color: #94a3b8;">Su cambio es:</p>
                      <p style="margin: 4px 0 0 0; font-size: 2.5em; font-weight: 800; color: #34d399; line-height: 1.2;">
                          $${cambio.toFixed(2)}
                      </p>
                  </div>
                  <div style="margin-top: 4px; font-size: 0.8em; color: #94a3b8;">
                      Presiona <kbd style="background: #14141E; color: #fff; padding: 2px 7px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.15);">ENTER</kbd> para continuar
                  </div>
              </div>
            `,
                        showConfirmButton: true,
                        confirmButtonText: "Siguiente Venta",
                        confirmButtonColor: "#7c3aed",
                        allowOutsideClick: false,
                        allowEscapeKey: false,
                        didOpen: () => {
                            const confirmBtn = Swal.getConfirmButton();
                            if (confirmBtn) confirmBtn.focus();
                            const popup = Swal.getPopup();
                            if (popup) {
                                popup.onkeydown = (e) => {
                                    if (e.key === "Enter") { e.preventDefault(); Swal.clickConfirm(); }
                                };
                            }
                        },
                    });
                }

                onVentaExitosa();
            } else {
                await Swal.fire({
                    icon: "error",
                    title: "Error",
                    text: res.message,
                    confirmButtonColor: "#e11d48",
                });
            }
        } catch (error) {
            console.error(error);
            await Swal.fire({
                icon: "error",
                title: "Error",
                text: "Fallo de sistema",
                confirmButtonColor: "#e11d48",
            });
        } finally {
            setTimeout(() => focusSearch(), 200);
        }
    }, [carrito, metodoPago, dineroRecibido, calcularTotal, onVentaExitosa, focusSearch]);

    return { procesarVenta };
}

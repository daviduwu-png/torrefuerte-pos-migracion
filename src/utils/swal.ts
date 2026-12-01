import Swal from "sweetalert2";

export const StyledSwal = Swal.mixin({
  background: "#0e0e15",
  color: "#ffffff",
  confirmButtonColor: "#7c3aed",
  cancelButtonColor: "#1b1b26",
  denyButtonColor: "#e11d48",
  customClass: {
    popup: "rounded-2xl border border-white/10 shadow-2xl",
    title: "text-white font-bold tracking-tight text-lg",
    htmlContainer: "text-slate-300 text-sm",
    confirmButton: "font-semibold rounded-xl px-5 py-2.5 text-sm",
    cancelButton: "font-semibold rounded-xl px-5 py-2.5 text-sm border border-white/10 text-slate-200",
    denyButton: "font-semibold rounded-xl px-5 py-2.5 text-sm",
    input: "bg-[#0a0a10] text-white border border-white/15 rounded-xl text-sm",
  },
});

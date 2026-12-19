import type { VariantProps } from "class-variance-authority";
import { cva } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "./cn";

const variantes = cva(
  "inline-flex h-9 items-center justify-center gap-2 rounded-lg border px-3.5 text-sm font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-45",
  {
    variants: {
      tipo: {
        padrao: "border-linha-forte bg-painel-2 text-texto hover:bg-linha",
        primario: "border-lima bg-lima font-semibold text-sobre-lima hover:bg-lima-forte",
        fantasma: "border-transparent bg-transparent text-suave hover:bg-painel-2 hover:text-texto",
      },
    },
    defaultVariants: { tipo: "padrao" },
  },
);

export type PropsBotao = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof variantes>;

export function Botao({ className, tipo, type = "button", ...props }: PropsBotao) {
  return <button type={type} className={cn(variantes({ tipo }), className)} {...props} />;
}

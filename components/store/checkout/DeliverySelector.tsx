"use client";

import { Truck, Store, PackageCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { LOCAL_INDRIVE_AGENCY_FEE } from "@/lib/constants";
import type { ShippingDeliveryMethod } from "@/lib/shipping-service";

interface Props {
  selected: ShippingDeliveryMethod;
  onChange: (val: ShippingDeliveryMethod) => void;
  userRole?: string | null;
}

export function DeliverySelector({ selected, onChange, userRole }: Props) {
  const isWholesale = userRole === "DISTRIBUIDOR";

  return (
    <section className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
      <h2 className="text-base font-bold mb-4 text-gray-900 font-heading">
        ¿Cómo deseas recibir tu pedido?
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {/* 1. Recojo en Agencia Shalom */}
        <button
          type="button"
          onClick={() => onChange("SHALOM_AGENCY")}
          className={cn(
            "flex items-start gap-3 p-4 rounded-2xl border-2 transition-all text-left cursor-pointer",
            selected === "SHALOM_AGENCY"
              ? "border-primary bg-[#11ABC4]/5 shadow-sm"
              : "border-gray-100 hover:border-gray-200"
          )}
        >
          <PackageCheck
            className={cn(
              "shrink-0 mt-0.5",
              selected === "SHALOM_AGENCY" ? "text-primary" : "text-gray-400"
            )}
            size={21}
          />
          <div className="min-w-0">
            <p className="font-bold text-sm text-gray-900 leading-tight">
              Recojo en Agencia Shalom
            </p>
            {!isWholesale && (
              <p className="text-[10px] text-primary font-bold uppercase tracking-wide mt-1">
                Envío: S/ {LOCAL_INDRIVE_AGENCY_FEE.toFixed(2)}
              </p>
            )}
          </div>
        </button>

        {/* 2. Envío a Domicilio */}
        <button
          type="button"
          onClick={() => onChange("SHIPPING")}
          className={cn(
            "flex items-start gap-3 p-4 rounded-2xl border-2 transition-all text-left cursor-pointer",
            selected === "SHIPPING"
              ? "border-primary bg-[#11ABC4]/5 shadow-sm"
              : "border-gray-100 hover:border-gray-200"
          )}
        >
          <Truck
            className={cn(
              "shrink-0 mt-0.5",
              selected === "SHIPPING" ? "text-primary" : "text-gray-400"
            )}
            size={21}
          />
          <div className="min-w-0">
            <p className="font-bold text-sm text-gray-900 leading-tight">
              Envío a Domicilio
            </p>
            <p className="text-[10px] text-gray-500 font-semibold mt-1">
              Entrega directa en tu dirección
            </p>
          </div>
        </button>

        {/* 3. Recojo en Tienda Tiburonazo */}
        <button
          type="button"
          onClick={() => onChange("PICKUP")}
          className={cn(
            "flex items-start gap-3 p-4 rounded-2xl border-2 transition-all text-left cursor-pointer",
            selected === "PICKUP"
              ? "border-primary bg-[#11ABC4]/5 shadow-sm"
              : "border-gray-100 hover:border-gray-200"
          )}
        >
          <Store
            className={cn(
              "shrink-0 mt-0.5",
              selected === "PICKUP" ? "text-primary" : "text-gray-400"
            )}
            size={21}
          />
          <div className="min-w-0">
            <p className="font-bold text-sm text-gray-900 leading-tight">
              Recojo en Tienda Tiburonazo
            </p>
            <p className="text-[10px] text-emerald-600 font-bold uppercase tracking-wide mt-1">
              Elige tu sede
            </p>
          </div>
        </button>
      </div>
    </section>
  );
}

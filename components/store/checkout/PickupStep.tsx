"use client";

import { Store, CheckCircle2, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DocumentLookupField,
  type DocumentLookupResult,
} from "./DocumentLookupField";

export interface PickupStoreOption {
  id: string;
  name: string;
  address: string | null;
}

interface Props {
  register: any;
  errors: any;
  stores: PickupStoreOption[];
  selectedStoreId?: string;
  onSelectStore: (storeId: string) => void;
  documentValue: string;
  onDocumentChange: (val: string) => void;
  onDocumentResolved: (res: DocumentLookupResult) => void;
}

export function PickupStep({
  register,
  errors,
  stores,
  selectedStoreId,
  onSelectStore,
  documentValue,
  onDocumentChange,
  onDocumentResolved,
}: Props) {
  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* 1. DATOS DE QUIEN RECOGE */}
      <section className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
        <h3 className="text-sm font-black uppercase tracking-wider text-gray-400">
          1. Datos de quien recoge el pedido
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <DocumentLookupField
              value={documentValue}
              onChange={onDocumentChange}
              onResolved={onDocumentResolved}
              error={errors.document?.message}
            />
          </div>

          <div>
            <label className="label-text">Nombres *</label>
            <input
              {...register("firstName")}
              className="input text-xs"
              placeholder="Nombres de quien recoge"
            />
            {errors.firstName && (
              <p className="text-[11px] text-rose-500 mt-0.5">
                {errors.firstName.message}
              </p>
            )}
          </div>

          <div>
            <label className="label-text">Apellidos *</label>
            <input
              {...register("lastName")}
              className="input text-xs"
              placeholder="Apellidos de quien recoge"
            />
            {errors.lastName && (
              <p className="text-[11px] text-rose-500 mt-0.5">
                {errors.lastName.message}
              </p>
            )}
          </div>

          <div className="md:col-span-2">
            <label className="label-text">Teléfono / WhatsApp *</label>
            <input
              {...register("phone")}
              className="input text-xs"
              placeholder="999999999"
              maxLength={9}
            />
            {errors.phone && (
              <p className="text-[11px] text-rose-500 mt-0.5">
                {errors.phone.message}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* 2. SELECTOR DE SEDE DESDE LA BD */}
      <section className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black uppercase tracking-wider text-gray-500 flex items-center gap-2">
            <Store size={16} className="text-primary" /> 2. Selecciona la tienda de recojo *
          </h3>
          <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-full">
            Sin costo de envío
          </span>
        </div>

        <input type="hidden" {...register("pickupStoreId")} />

        {stores.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {stores.map((store) => {
              const active = selectedStoreId === store.id;
              return (
                <button
                  key={store.id}
                  type="button"
                  onClick={() => onSelectStore(store.id)}
                  className={cn(
                    "p-4 rounded-2xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between gap-2",
                    active
                      ? "border-primary bg-primary/5 shadow-sm"
                      : "border-gray-100 hover:border-gray-200 bg-white"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-sm text-gray-900 leading-snug">
                      {store.name}
                    </span>
                    {active && (
                      <CheckCircle2 size={18} className="text-primary shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] text-gray-500 flex items-start gap-1">
                    <MapPin size={12} className="shrink-0 mt-0.5 text-gray-400" />
                    <span>{store.address || `Sede ${store.name}`}</span>
                  </p>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
            No hay sedes registradas en este momento. Selecciona otra modalidad o
            contáctanos.
          </div>
        )}

        {errors.pickupStoreId && (
          <p className="text-xs text-rose-500 font-medium">
            {errors.pickupStoreId.message}
          </p>
        )}
      </section>
    </div>
  );
}

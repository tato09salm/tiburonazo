"use client";

import { useEffect, useState } from "react";
import { PackageCheck } from "lucide-react";
import { UbigeoSelects } from "../UbigeoSelects";
import {
  DocumentLookupField,
  type DocumentLookupResult,
} from "./DocumentLookupField";

interface Props {
  register: any;
  errors: any;
  documentValue: string;
  onDocumentChange: (val: string) => void;
  onDocumentResolved: (res: DocumentLookupResult) => void;
  ubigeoValue: string;
  onUbigeoChange: (val: string) => void;
  userRole?: string | null;
}

export function ShalomAgencyStep({
  register,
  errors,
  documentValue,
  onDocumentChange,
  onDocumentResolved,
  ubigeoValue,
  onUbigeoChange,
  userRole,
}: Props) {
  const [dept, setDept] = useState(
    ubigeoValue && ubigeoValue.length === 6 ? ubigeoValue.substring(0, 2) : ""
  );
  const [prov, setProv] = useState(
    ubigeoValue && ubigeoValue.length === 6 ? ubigeoValue.substring(0, 4) : ""
  );
  const [dist, setDist] = useState(
    ubigeoValue && ubigeoValue.length === 6 ? ubigeoValue : ""
  );

  // Sincronizar si el ubigeo llega precargado desde el perfil/último pedido
  useEffect(() => {
    if (ubigeoValue && ubigeoValue.length === 6 && ubigeoValue !== dist) {
      setDept(ubigeoValue.substring(0, 2));
      setProv(ubigeoValue.substring(0, 4));
      setDist(ubigeoValue);
    }
  }, [ubigeoValue, dist]);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* 1. DATOS DE QUIEN RECOGE EN AGENCIA */}
      <section className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
        <h3 className="text-sm font-black uppercase tracking-wider text-gray-400">
          1. Datos de quien recoge en Agencia Shalom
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

      {/* 2. AGENCIA SHALOM DE DESTINO */}
      <section className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-sm font-black uppercase tracking-wider text-gray-500 flex items-center gap-2">
            <PackageCheck size={16} className="text-primary" /> 2. Agencia Shalom de destino *
          </h3>
        </div>

        <input type="hidden" {...register("shalomUbigeo")} />

        <div className="space-y-3">
          <UbigeoSelects
            dept={dept}
            prov={prov}
            dist={dist}
            onChange={(type, val) => {
              if (type === "dept") {
                setDept(val);
                setProv("");
                setDist("");
                onUbigeoChange("");
              } else if (type === "prov") {
                setProv(val);
                setDist("");
                onUbigeoChange("");
              } else {
                setDist(val);
                onUbigeoChange(val);
              }
            }}
          />
          {errors.shalomUbigeo && (
            <p className="text-[11px] text-rose-500 font-medium">
              {errors.shalomUbigeo.message}
            </p>
          )}

          <div>
            <label className="label-text">
              Nombre / Sede de Agencia Shalom *
            </label>
            <input
              {...register("shalomAgency")}
              className="input text-xs"
              placeholder="Ej: Shalom Lima - La Victoria, Shalom Piura - Terminal, etc."
            />
            {errors.shalomAgency && (
              <p className="text-[11px] text-rose-500 mt-0.5">
                {errors.shalomAgency.message}
              </p>
            )}
          </div>
        </div>

      </section>
    </div>
  );
}

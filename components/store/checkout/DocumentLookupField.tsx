"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";

export interface DocumentLookupResult {
  document: string;
  type: "DNI" | "RUC";
  firstName: string;
  lastName: string;
  businessName: string;
  address: string;
}

interface Props {
  value: string;
  onChange: (val: string) => void;
  onResolved?: (result: DocumentLookupResult) => void;
  error?: string;
  label?: string;
  placeholder?: string;
  autoLookupOnMount?: boolean;
}

export function DocumentLookupField({
  value,
  onChange,
  onResolved,
  error,
  label = "DNI o RUC *",
  placeholder = "8 dígitos (DNI) u 11 dígitos (RUC)",
  autoLookupOnMount = false,
}: Props) {
  const [loading, setLoading] = useState(false);
  const lastQueriedRef = useRef<string>("");
  const mountedRef = useRef(false);

  const cleanValue = (value || "").replace(/\D/g, "").slice(0, 11);
  const isValidLength = cleanValue.length === 8 || cleanValue.length === 11;

  async function runLookup(numero: string, force = false) {
    if (!/^(?:\d{8}|\d{11})$/.test(numero)) return;
    if (!force && lastQueriedRef.current === numero) return;

    lastQueriedRef.current = numero;
    setLoading(true);

    try {
      const res = await fetch(`/api/document-lookup?numero=${encodeURIComponent(numero)}`);
      const data = await res.json();

      if (data.found) {
        onResolved?.({
          document: data.document,
          type: data.type,
          firstName: data.firstName || "",
          lastName: data.lastName || "",
          businessName: data.businessName || "",
          address: data.address || "",
        });
      }
    } catch {
      // Silencioso: el usuario puede continuar escribiendo normalmente
    } finally {
      setLoading(false);
    }
  }

  // Consulta silenciosa al completar 8 (DNI) u 11 (RUC) dígitos
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      if (!autoLookupOnMount) {
        if (isValidLength) {
          lastQueriedRef.current = cleanValue;
        }
        return;
      }
    }

    if (!isValidLength) {
      return;
    }

    const timer = setTimeout(() => {
      runLookup(cleanValue);
    }, 350);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cleanValue]);

  return (
    <div className="space-y-1">
      <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wide">
        {label}
      </label>

      <div className="relative">
        <input
          type="text"
          inputMode="numeric"
          value={cleanValue}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, "").slice(0, 11);
            onChange(digits);
          }}
          placeholder={placeholder}
          maxLength={11}
          className="input text-xs pr-9 font-mono tracking-wide"
        />
        {loading && (
          <Loader2
            size={15}
            className="animate-spin text-primary absolute right-3 top-1/2 -translate-y-1/2"
          />
        )}
      </div>

      {error && (
        <p className="text-[11px] text-rose-500 font-semibold">{error}</p>
      )}
    </div>
  );
}

"use client";

import { useState, useEffect, useMemo, useRef, useTransition } from "react";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useCart } from "@/hooks/useCart";
import { useSession } from "next-auth/react";
import { useForm, SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  checkoutSchema,
  type CheckoutFormData,
} from "@/lib/validations/checkout.schema";
import { getMyAddresses } from "@/actions/address.actions";
import { getPickupStores } from "@/actions/order.actions";
import { getCheckoutPrefillData } from "@/actions/account.actions";
import {
  calculateShippingBreakdown,
  type ShippingDeliveryMethod,
} from "@/lib/shipping-service";

import { StepIndicator } from "@/components/store/checkout/StepIndicator";
import { OrderSummary } from "@/components/store/checkout/OrderSummary";
import { PaymentSection } from "@/components/store/checkout/PaymentSection";
import { DeliverySelector } from "@/components/store/checkout/DeliverySelector";
import { ShippingStep } from "@/components/store/checkout/ShippingStep";
import { ShalomAgencyStep } from "@/components/store/checkout/ShalomAgencyStep";
import {
  PickupStep,
  type PickupStoreOption,
} from "@/components/store/checkout/PickupStep";
import type { DocumentLookupResult } from "@/components/store/checkout/DocumentLookupField";

interface DBAddress {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  address: string;
  reference: string | null;
  ubigeo: string;
  isDefault: boolean;
  userId: string;
  createdAt: Date;
}

interface FinalOrderPayload {
  deliveryMethod: ShippingDeliveryMethod;
  firstName: string;
  lastName: string;
  phone: string;
  address: string;
  reference: string;
  ubigeo: string;
  document: string;
  pickupStoreId?: string;
  pickupStoreName?: string;
  shalomAgency?: string;
}

export default function CheckoutPage() {
  const { items, total, updateQuantity, removeItem } = useCart();
  const { data: session } = useSession();
  const [, startTransition] = useTransition();

  const [currentStep, setCurrentStep] = useState<number>(1);
  const [paymentMethod, setPaymentMethod] = useState<string>("WHATSAPP");
  const [addresses, setAddresses] = useState<DBAddress[]>([]);
  const [pickupStores, setPickupStores] = useState<PickupStoreOption[]>([]);
  const [prefillUser, setPrefillUser] = useState<{
    firstName: string;
    lastName: string;
    phone: string;
    role: string;
  }>({
    firstName: "",
    lastName: "",
    phone: "",
    role: "CLIENTE",
  });

  const [finalPayload, setFinalPayload] = useState<FinalOrderPayload | null>(
    null
  );

  const totalWeight = useMemo(
    () => items.reduce((acc, item) => acc + 0.2 * item.quantity, 0),
    [items]
  );

  const hasInitialized = useRef(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CheckoutFormData>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      deliveryMethod: "SHALOM_AGENCY",
      addressId: "",
      pickupStoreId: "",
      shalomUbigeo: "",
      shalomAgency: "",
      document: "",
      firstName: "",
      lastName: "",
      phone: "",
    },
  });

  const selectedMethod = watch("deliveryMethod");
  const selectedAddressId = watch("addressId");
  const selectedStoreId = watch("pickupStoreId");
  const selectedShalomUbigeo = watch("shalomUbigeo") || "";
  const documentValue = watch("document") || "";

  // 1. Carga inicial y autocompletado desde BD (direcciones, sedes, perfil, DNI/RUC y últimas preferencias)
  useEffect(() => {
    startTransition(async () => {
      const [addrRes, storesRes, prefill] = await Promise.all([
        getMyAddresses(),
        getPickupStores(),
        getCheckoutPrefillData(),
      ]);

      const typedAddrs = addrRes as DBAddress[];
      setAddresses(typedAddrs);
      setPickupStores(storesRes);

      if (!hasInitialized.current) {
        const defaultAddr =
          typedAddrs.find((a) => a.isDefault) || typedAddrs[0];
        if (defaultAddr) {
          setValue("addressId", defaultAddr.id);
        }

        const preferredStore =
          (prefill?.lastPickupStoreId &&
            storesRes.find((s) => s.id === prefill.lastPickupStoreId)) ||
          storesRes[0];
        if (preferredStore) {
          setValue("pickupStoreId", preferredStore.id);
        }

        if (prefill) {
          setPrefillUser({
            firstName: prefill.firstName || "",
            lastName: prefill.lastName || "",
            phone: prefill.phone || "",
            role: prefill.role || "CLIENTE",
          });
          if (prefill.document) setValue("document", prefill.document);
          if (prefill.firstName) setValue("firstName", prefill.firstName);
          if (prefill.lastName) setValue("lastName", prefill.lastName);
          if (prefill.phone) setValue("phone", prefill.phone);
          if (prefill.lastShalomUbigeo)
            setValue("shalomUbigeo", prefill.lastShalomUbigeo);
          if (prefill.lastShalomAgency)
            setValue("shalomAgency", prefill.lastShalomAgency);
        } else if (session?.user) {
          const user = session.user as {
            firstName?: string;
            lastName?: string;
            role?: string;
          };
          setPrefillUser((prev) => ({
            ...prev,
            firstName: user.firstName || "",
            lastName: user.lastName || "",
            role: user.role || "CLIENTE",
          }));
          if (user.firstName) setValue("firstName", user.firstName);
          if (user.lastName) setValue("lastName", user.lastName);
        }

        hasInitialized.current = true;
      }
    });
  }, [session, setValue]);

  const effectiveRole =
    (session?.user as { role?: string } | undefined)?.role || prefillUser.role;

  // 2. Cálculo reactivo del envío según matriz (Vista Sistemas vs. Vista Cliente)
  const shippingBreakdown = useMemo(() => {
    let destUbigeo = "";
    if (selectedMethod === "SHIPPING" && selectedAddressId) {
      const target = addresses.find((a) => a.id === selectedAddressId);
      destUbigeo = target?.ubigeo || "";
    } else if (selectedMethod === "SHALOM_AGENCY") {
      destUbigeo = selectedShalomUbigeo;
    }

    return calculateShippingBreakdown({
      deliveryMethod: selectedMethod,
      userRole: effectiveRole,
      destUbigeo,
      totalWeight,
    });
  }, [
    selectedMethod,
    selectedAddressId,
    selectedShalomUbigeo,
    addresses,
    effectiveRole,
    totalWeight,
  ]);

  // Cuando la API RENIEC/SUNAT resuelve el DNI/RUC, autocompleta nombres/apellidos
  const handleDocumentResolved = (res: DocumentLookupResult) => {
    if (res.firstName) {
      setValue("firstName", res.firstName, { shouldValidate: true });
    }
    if (res.lastName) {
      setValue("lastName", res.lastName, { shouldValidate: true });
    }
    setPrefillUser((prev) => ({
      ...prev,
      firstName: res.firstName || prev.firstName,
      lastName: res.lastName || prev.lastName,
    }));
  };

  // 3. Envío del paso 1
  const onSubmitForm: SubmitHandler<CheckoutFormData> = (data) => {
    let payload: FinalOrderPayload;

    if (data.deliveryMethod === "SHIPPING") {
      const addr = addresses.find((a) => a.id === data.addressId);
      payload = {
        deliveryMethod: "SHIPPING",
        firstName: addr?.firstName || data.firstName || "",
        lastName: addr?.lastName || data.lastName || "",
        phone: addr?.phone || data.phone || "",
        address: addr?.address || "",
        reference: addr?.reference || "",
        ubigeo: addr?.ubigeo || "",
        document: data.document,
      };
    } else if (data.deliveryMethod === "SHALOM_AGENCY") {
      payload = {
        deliveryMethod: "SHALOM_AGENCY",
        firstName: data.firstName || "",
        lastName: data.lastName || "",
        phone: data.phone || "",
        document: data.document,
        shalomAgency: data.shalomAgency?.trim() || "",
        address: `Agencia Shalom: ${data.shalomAgency?.trim() || ""}`,
        reference: "Envío interprovincial Shalom (flete contraentrega)",
        ubigeo: data.shalomUbigeo || "130101",
      };
    } else {
      const store = pickupStores.find((s) => s.id === data.pickupStoreId);
      payload = {
        deliveryMethod: "PICKUP",
        firstName: data.firstName || "",
        lastName: data.lastName || "",
        phone: data.phone || "",
        document: data.document,
        pickupStoreId: store?.id || data.pickupStoreId,
        pickupStoreName: store?.name || "Tienda Principal",
        address:
          store?.address || (store ? `Sede ${store.name}` : "Recojo en tienda"),
        reference: store
          ? `Recojo en tienda: ${store.name}`
          : "Recojo en tienda",
        ubigeo: "130101",
      };
    }

    setFinalPayload(payload);
    setCurrentStep(2);
    window.scrollTo(0, 0);
  };

  if (items.length === 0) {
    return (
      <div className="p-16 text-center flex flex-col items-center justify-center min-h-[55vh] space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
          <ShoppingBag size={30} />
        </div>
        <div className="space-y-1">
          <p className="font-bold text-lg text-gray-800">
            Tu carrito de compras se encuentra vacío
          </p>
          <p className="text-xs text-gray-500">
            Explora nuestro catálogo y agrega los productos que deseas comprar.
          </p>
        </div>
        <Link
          href="/productos"
          className="btn-primary px-6 py-3 rounded-2xl text-xs font-bold inline-flex items-center gap-2"
        >
          <ShoppingBag size={15} /> Ir a la tienda
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 pt-2 pb-8">
      <StepIndicator currentStep={currentStep} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mt-6">
        <div className="lg:col-span-2">
          {currentStep === 1 ? (
            <form
              id="checkout-form"
              onSubmit={handleSubmit(onSubmitForm)}
              className="space-y-6"
            >
              <DeliverySelector
                selected={selectedMethod}
                onChange={(val: ShippingDeliveryMethod) =>
                  setValue("deliveryMethod", val)
                }
                userRole={effectiveRole}
              />

              {selectedMethod === "SHIPPING" && (
                <ShippingStep
                  addresses={addresses}
                  selectedAddressId={selectedAddressId}
                  onSelectAddress={(id: string) =>
                    setValue("addressId", id, { shouldValidate: true })
                  }
                  onRefreshAddresses={async () => {
                    const res = (await getMyAddresses()) as DBAddress[];
                    setAddresses(res);
                    return res;
                  }}
                  documentValue={documentValue}
                  onDocumentChange={(val) =>
                    setValue("document", val, { shouldValidate: true })
                  }
                  onDocumentResolved={handleDocumentResolved}
                  prefillUser={prefillUser}
                  errors={errors}
                />
              )}

              {selectedMethod === "SHALOM_AGENCY" && (
                <ShalomAgencyStep
                  register={register}
                  errors={errors}
                  documentValue={documentValue}
                  onDocumentChange={(val) =>
                    setValue("document", val, { shouldValidate: true })
                  }
                  onDocumentResolved={handleDocumentResolved}
                  ubigeoValue={selectedShalomUbigeo}
                  onUbigeoChange={(val) =>
                    setValue("shalomUbigeo", val, { shouldValidate: true })
                  }
                  userRole={effectiveRole}
                />
              )}

              {selectedMethod === "PICKUP" && (
                <PickupStep
                  register={register}
                  errors={errors}
                  stores={pickupStores}
                  selectedStoreId={selectedStoreId}
                  onSelectStore={(id: string) =>
                    setValue("pickupStoreId", id, { shouldValidate: true })
                  }
                  documentValue={documentValue}
                  onDocumentChange={(val) =>
                    setValue("document", val, { shouldValidate: true })
                  }
                  onDocumentResolved={handleDocumentResolved}
                />
              )}
            </form>
          ) : (
            <PaymentSection
              formData={finalPayload}
              ubigeo={finalPayload?.ubigeo}
              paymentMethod={paymentMethod}
              setPaymentMethod={setPaymentMethod}
              onBack={() => setCurrentStep(1)}
              total={total}
              shippingBreakdown={shippingBreakdown}
              items={items}
            />
          )}
        </div>

        <OrderSummary
          items={items}
          total={total}
          shippingBreakdown={shippingBreakdown}
          isCalculating={false}
          step={currentStep}
          formId="checkout-form"
          deliveryMethod={selectedMethod}
          onUpdateQuantity={updateQuantity}
          onRemoveItem={removeItem}
        />
      </div>
    </div>
  );
}

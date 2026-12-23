import { redirect } from "next/navigation";
import { getGoogleOnboardingData } from "@/actions/auth.actions";
import { CompleteGoogleRegistration } from "@/components/auth/CompleteGoogleRegistration";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Completar Registro - TIBURONAZO",
};

export default async function CompleteGoogleRegistrationPage() {
  const googleData = await getGoogleOnboardingData();

  if (!googleData) {
    redirect("/registro");
  }

  return <CompleteGoogleRegistration googleData={googleData} />;
}

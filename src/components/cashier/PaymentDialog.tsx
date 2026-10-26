"use client";

import React, { useState } from "react";
import toast from "react-hot-toast";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, getApiErrorMessage } from "@/lib/api-client";
import type {
  PaymentProvider,
  PaymentVerificationResult,
  PaymentVerifySuccessResponse,
  VerifyPaymentRequestBody,
} from "@/types/payment";
import { PaymentType } from "@/types/pos";

const PROVIDERS: { value: PaymentProvider; label: string }[] = [
  { value: "cbe", label: "CBE" },
  { value: "telebirr", label: "Telebirr" },
  { value: "abyssinia", label: "Abyssinia Bank" },
  { value: "dashen", label: "Dashen Bank" },
];

export interface PaymentDialogProps {
  triggerLabel?: string;
  onConfirm: (paymentType: PaymentType, verificationId?: number | null) => void;
}

export default function PaymentDialog({
  triggerLabel = "Pay",
  onConfirm,
}: PaymentDialogProps) {
  const [open, setOpen] = useState(false);
  const [paymentType, setPaymentType] = useState<PaymentType>("cash");
  const [provider, setProvider] = useState<PaymentProvider | "">("");
  const [reference, setReference] = useState("");
  const [suffix, setSuffix] = useState("");
  const [verification, setVerification] = useState<PaymentVerificationResult | null>(null);
  const [verifying, setVerifying] = useState(false);

  const requiresVerification = paymentType === "mobile_money";
  const needsSuffix = provider === "cbe" || provider === "abyssinia";

  const reset = () => {
    setPaymentType("cash");
    setProvider("");
    setReference("");
    setSuffix("");
    setVerification(null);
    setVerifying(false);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) reset();
  };

  const handlePaymentTypeChange = (value: string) => {
    setPaymentType(value as PaymentType);
    setProvider("");
    setReference("");
    setSuffix("");
    setVerification(null);
  };

  const handleVerify = async () => {
    if (!provider) {
      toast.error("Select a payment provider.");
      return;
    }
    if (!reference.trim()) {
      toast.error("Enter the transaction reference.");
      return;
    }
    if (needsSuffix && !suffix.trim()) {
      toast.error("Enter the account suffix.");
      return;
    }

    setVerifying(true);
    setVerification(null);
    try {
      const data = await api.post<PaymentVerifySuccessResponse, VerifyPaymentRequestBody>(
        "/api/payments/verify",
        {
          provider,
          reference: reference.trim(),
          suffix: needsSuffix ? suffix.trim() : undefined,
        }
      );
      setVerification(data.verification);
      toast.success("Payment receipt verified.");
    } catch (error) {
      toast.error(
        getApiErrorMessage(error, "Failed to verify the payment receipt.")
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleConfirm = () => {
    if (requiresVerification && !verification) {
      toast.error("Verify the payment receipt before confirming.");
      return;
    }
    onConfirm(paymentType, verification?.id ? Number(verification.id) : null);
    setOpen(false);
    reset();
  };

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogTrigger asChild>
        <Button>{triggerLabel}</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Complete Payment</AlertDialogTitle>
          <AlertDialogDescription>
            Choose a payment method to complete this visit.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="mt-4 space-y-3">
          <Select value={paymentType} onValueChange={handlePaymentTypeChange}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select payment method" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="cash">Cash</SelectItem>
              <SelectItem value="mobile_money">Mobile Money</SelectItem>
              <SelectItem value="card">Card</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>

          {requiresVerification && (
            <div className="space-y-2 rounded-lg border p-3">
              <Select
                value={provider}
                onValueChange={(value: string) => {
                  setProvider(value as PaymentProvider);
                  setSuffix("");
                  setVerification(null);
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select provider" />
                </SelectTrigger>
                <SelectContent>
                  {PROVIDERS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Input
                placeholder="Transaction reference"
                value={reference}
                onChange={(event) => {
                  setReference(event.target.value);
                  setVerification(null);
                }}
              />

              {needsSuffix && (
                <Input
                  placeholder={
                    provider === "cbe"
                      ? "Last 8 digits of account"
                      : "Last 5 digits of account"
                  }
                  value={suffix}
                  onChange={(event) => {
                    setSuffix(event.target.value);
                    setVerification(null);
                  }}
                />
              )}

              <Button
                type="button"
                variant="outline"
                onClick={handleVerify}
                disabled={verifying || Boolean(verification)}
              >
                {verifying ? "Verifying..." : verification ? "Verified" : "Verify Receipt"}
              </Button>

              {verification && (
                <p className="text-xs text-muted-foreground">
                  Verified amount: {Number(verification.amount).toLocaleString()} ETB
                  {verification.payerName ? ` · ${verification.payerName}` : ""}
                </p>
              )}
            </div>
          )}
        </div>

        <AlertDialogFooter className="mt-4">
          <AlertDialogCancel>Go Back</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            disabled={requiresVerification && !verification}
          >
            Confirm Payment
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

"use client";

import React, { useState } from "react";
import axios from "axios";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Camera, QrCode } from "lucide-react";
import { Scanner } from "@yudiel/react-qr-scanner";
import toast from "react-hot-toast";
import { getApiErrorMessage, unwrapApiData } from "@/lib/api-client";
import { PaymentProvider, PaymentVerificationResult } from "@/types/payment";

interface DisplayPaymentDetails {
  transactionId?: string;
  status?: string;
  amount?: number | string;
  payerName?: string | null;
  date?: string | Date;
}

const NormalizedPaymentDetails: React.FC<{ details: DisplayPaymentDetails | null }> = ({
  details,
}) => {
  if (!details) return null;

  const formatDate = (dateString?: string | Date) => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return String(dateString);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const amountNumber = details.amount ? parseFloat(String(details.amount)) : null;

  return (
    <div className="mt-4 p-4 rounded-lg border bg-card text-card-foreground">
      <h3 className="text-lg font-semibold mb-2">Transaction Details</h3>
      <div className="space-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Payer Name:</span>
          <span className="font-medium">{details.payerName || "N/A"}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Transaction ID:</span>
          <span className="font-medium">{details.transactionId || "N/A"}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Status:</span>
          <span className="font-medium">{details.status || "N/A"}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Date:</span>
          <span className="font-medium">{formatDate(details.date)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Amount:</span>
          <span className="font-bold text-lg">
            {amountNumber !== null && !isNaN(amountNumber)
              ? `${amountNumber.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                })} Birr`
              : "N/A"}
          </span>
        </div>
      </div>
    </div>
  );
};

export default function PaymentVerifier() {
  const [isVerifyingPayment, setIsVerifyingPayment] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentProvider | "">("");
  const [transactionNumber, setTransactionNumber] = useState("");
  const [suffix, setSuffix] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [paymentDetails, setPaymentDetails] = useState<DisplayPaymentDetails | null>(null);

  async function handleVerifyPayment() {
    if (!paymentMethod) {
      toast.error("Please select a payment method.");
      return;
    }
    if (!transactionNumber) {
      toast.error("Please enter a transaction number.");
      return;
    }
    if (paymentMethod === "cbe" && !suffix) {
      toast.error("Please enter a suffix for CBE Birr.");
      return;
    }
    if (paymentMethod === "abyssinia" && !suffix) {
      toast.error("Please enter the suffix for Abyssinia Bank.");
      return;
    }

    setPaymentDetails(null);
    setIsVerifyingPayment(true);

    try {
      const response = await axios.post("/api/payments/verify", {
        provider: paymentMethod,
        reference: transactionNumber,
        suffix: suffix || undefined,
      });

      const data = unwrapApiData(response.data) as {
        verification: PaymentVerificationResult;
      };
      const verification = data.verification;
      setPaymentDetails({
        transactionId: verification.reference,
        status: "Completed",
        amount: verification.amount,
        payerName: verification.payerName,
        date: verification.verifiedAt,
      });
      toast.success("Payment confirmed successfully!");
    } catch (error) {
      console.error("Payment verification failed:", error);
      setPaymentDetails(null);
      toast.error(
        getApiErrorMessage(
          error,
          "Failed to verify payment. Please check your connection."
        )
      );
    } finally {
      setIsVerifyingPayment(false);
      setTransactionNumber("");
      setSuffix("");
    }
  }

  function handleScan(result: Array<{ rawValue: string }> | null | undefined) {
    if (result && result.length > 0) {
      setTransactionNumber(result[0].rawValue);
      setIsScanning(false);
      toast.success("Transaction number extracted successfully.");
    }
  }

  function handleError(error: unknown) {
    console.error("Camera access error:", error);
    const err = error as { name?: string };
    if (
      err.name === "NotAllowedError" ||
      err.name === "PermissionDeniedError"
    ) {
      toast.error(
        "Camera access denied. Please enable camera permissions in your browser settings."
      );
    } else {
      toast.error("An unexpected error occurred while accessing the camera.");
    }
    setIsScanning(false);
  }

  function handleDialogClose(open: boolean) {
    if (!open) {
      setPaymentDetails(null);
      setPaymentMethod("");
      setTransactionNumber("");
      setSuffix("");
      setIsScanning(false);
    }
  }

  return (
    <Dialog onOpenChange={handleDialogClose}>
      <DialogTrigger asChild>
        <Button variant={"outline"}>Confirm Payment</Button>
      </DialogTrigger>
      <DialogContent className={"space-y-4"}>
        <DialogHeader>
          <DialogTitle>Verify Transaction</DialogTitle>
        </DialogHeader>
        <Select
          onValueChange={(val: string) => setPaymentMethod(val as PaymentProvider)}
          value={paymentMethod}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Choose Payment Method" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="cbe">CBE</SelectItem>
            <SelectItem value="telebirr">Telebirr</SelectItem>
            <SelectItem value="abyssinia">Abyssinia Bank</SelectItem>
            <SelectItem value="dashen">Dashen Bank</SelectItem>
          </SelectContent>
        </Select>

        {paymentMethod && (
          <>
            {paymentMethod === "cbe" && (
              <Input
                placeholder="Enter the last 8 digits of your account"
                value={suffix}
                onChange={(e) => setSuffix(e.target.value)}
              />
            )}

            {paymentMethod === "abyssinia" && (
              <Input
                placeholder="Enter the last 5 digits of your account"
                value={suffix}
                onChange={(e) => setSuffix(e.target.value)}
              />
            )}

            <div className="flex items-center gap-2">
              <Input
                placeholder="Enter Transaction Number"
                value={transactionNumber}
                onChange={(e) => setTransactionNumber(e.target.value)}
              />

              {paymentMethod === "cbe" && (
                <Button
                  onClick={() => setIsScanning(!isScanning)}
                  variant="outline"
                  size="icon"
                >
                  {isScanning ? (
                    <QrCode className="h-4 w-4" />
                  ) : (
                    <Camera className="h-4 w-4" />
                  )}
                </Button>
              )}
            </div>

            {isScanning && (
              <div className="w-full h-48 rounded-md overflow-hidden">
                <Scanner
                  onScan={handleScan}
                  onError={handleError}
                  constraints={{ facingMode: "environment" }}
                />
              </div>
            )}

            <Button
              onClick={handleVerifyPayment}
              disabled={
                isVerifyingPayment ||
                !transactionNumber ||
                (paymentMethod === "cbe" && !suffix) ||
                (paymentMethod === "abyssinia" && !suffix)
              }
            >
              {isVerifyingPayment ? "Verifying..." : "Verify"}
            </Button>

            {paymentDetails && (
              <NormalizedPaymentDetails details={paymentDetails} />
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

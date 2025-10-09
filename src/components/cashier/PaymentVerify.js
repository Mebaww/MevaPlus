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

const VERIFICATION_API_KEY = process.env.NEXT_PUBLIC_VERIFICATION_API_KEY;

const NormalizedPaymentDetails = ({ details }) => {
  if (!details) return null;

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString;
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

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
            {details.amount
              ? `${parseFloat(details.amount).toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                })} Birr`
              : "N/A"}
          </span>
        </div>
      </div>
    </div>
  );
};

function normalizeResponse(provider, rawResponse) {
  switch (provider) {
    case "telebirr":
      return rawResponse.success && rawResponse.data
        ? {
            transactionId: rawResponse.data.receiptNo,
            status: rawResponse.data.transactionStatus,
            amount: parseFloat(rawResponse.data.totalPaidAmount),
            payerName: rawResponse.data.payerName,
            date: rawResponse.data.paymentDate,
          }
        : null;
    case "cbe":
      return rawResponse.success
        ? {
            transactionId: rawResponse.reference,
            status: "Completed",
            amount: parseFloat(
              String(rawResponse.amount).replace(/,/g, "").replace(" ETB", "")
            ),
            payerName: rawResponse.payer,
            date: rawResponse.date,
          }
        : null;

    case "dashen":
      return rawResponse.success
        ? {
            transactionId: rawResponse.transactionReference,
            status: "Completed",
            amount: parseFloat(rawResponse.total),
            payerName: rawResponse.senderName,
            date: new Date().toISOString(),
          }
        : null;
    case "abyssinia":
      return rawResponse.success && rawResponse.data
        ? {
            transactionId: rawResponse.data.reference,
            status: "Completed",
            amount: parseFloat(rawResponse.data.amount),
            payerName: rawResponse.data.payer,
            date: rawResponse.data.date,
          }
        : null;
    default:
      return null;
  }
}

export default function PaymentVerifier() {
  const [isVerifyingPayment, setIsVerifyingPayment] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("");
  const [transactionNumber, setTransactionNumber] = useState("");
  const [suffix, setSuffix] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [paymentDetails, setPaymentDetails] = useState(null);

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
    var requestBody;

    switch (paymentMethod) {
      case "cbe":
        requestBody = {
          reference: transactionNumber,
          accountSuffix: suffix,
        };
        break;
      case "abyssinia":
        requestBody = {
          reference: transactionNumber,
          suffix: suffix,
        };
        break;
      case "telebirr":
      case "dashen":
      default:
        requestBody = { reference: transactionNumber };
        break;
    }

    try {
      var res = await axios.post(
        "https://verifyapi.leulzenebe.pro/verify-" + paymentMethod,
        requestBody,
        {
          headers: {
            "Content-Type": "application/json",
            "x-api-key": VERIFICATION_API_KEY,
          },
        }
      );

      var normalizedData = normalizeResponse(paymentMethod, res.data);

      if (normalizedData && normalizedData.status === "Completed") {
        setPaymentDetails(normalizedData);
        toast.success("Payment confirmed successfully!");
      } else {
        setPaymentDetails(null);
        toast.error("Invalid transaction or incomplete status.");
      }
    } catch (error) {
      console.error("Payment verification failed:", error);
      toast.error("Failed to verify payment. Please check your connection.");
    } finally {
      setIsVerifyingPayment(false);
      setTransactionNumber("");
      setSuffix("");
    }
  }

  function handleScan(result) {
    if (result && result.length > 0) {
      setTransactionNumber(result[0].rawValue);
      setIsScanning(false);
      toast.success("Transaction number extracted successfully.");
    }
  }

  function handleError(error) {
    console.error("Camera access error:", error);
    if (
      error.name === "NotAllowedError" ||
      error.name === "PermissionDeniedError"
    ) {
      toast.error(
        "Camera access denied. Please enable camera permissions in your browser settings."
      );
    } else {
      toast.error("An unexpected error occurred while accessing the camera.");
    }
    setIsScanning(false);
  }

  function handleDialogClose(open) {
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
        <Select onValueChange={setPaymentMethod} value={paymentMethod}>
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

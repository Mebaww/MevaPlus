"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";
import axios from "axios";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "../../components/ui/tabs";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "../../components/ui/card";
import { ModeToggle } from "../../components/mode-toggle";
import CashierCard from "@/components/cashier/CashierCard";
import toast from "react-hot-toast";
import CashierSkeleton from "@/components/cashier/cashierSkeleton";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { HandPlatter, Settings, Camera, QrCode } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Scanner } from "@yudiel/react-qr-scanner";


const VERIFICATION_API_KEY = process.env.NEXT_PUBLIC_VERIFICATION_API_KEY;

const formatDateAndCheck = (dateString) => {
  if (!dateString) return { formattedDate: "N/A", isToday: false };


  const [datePart, timePart] = dateString.split(" ");
  const [day, month, year] = datePart.split("-");

  const isoFormattedString = `${year}-${month}-${day}T${timePart}Z`;

  const date = new Date(isoFormattedString);
  const today = new Date();

  if (isNaN(date.getTime())) {
    console.error("Failed to parse date string:", dateString);
    return { formattedDate: "Invalid Date", isToday: false };
  }

  const isToday =
    date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear();

  const formattedDate = date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return { formattedDate, isToday };
};

// New component to display payment details
const PaymentDetails = ({ details }) => {
  if (!details) return null;

  const { formattedDate, isToday } = formatDateAndCheck(details.paymentDate);
  return (
    <Card className="mt-4">
      <CardHeader>
        <CardTitle>Transaction Details</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Payer Name:</span>
          <span className="font-medium">{details.payerName}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Payer No:</span>
          <span className="font-medium">{details.payerTelebirrNo}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Credited To:</span>
          <span className="font-medium">{details.creditedPartyName}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Account No:</span>
          <span className="font-medium">{details.creditedPartyAccountNo}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Payment Date:</span>
          <span className="font-medium flex items-center gap-1">
            {formattedDate}
            {isToday ? (
              <span title="Transaction is from today">✔️</span>
            ) : (
              <span title="Transaction is NOT from today">❌</span>
            )}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Transaction Status:</span>
          <span className="font-medium">{details.transactionStatus}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Receipt No:</span>
          <span className="font-medium">{details.receiptNo}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Total Paid:</span>
          <span className="font-bold text-lg text-popover-foreground">
            {details.totalPaidAmount.toLocaleString("en-US", {
              minimumFractionDigits: 2,
            })}
          </span>
        </div>
      </CardContent>
    </Card>
  );
};

export default function CashierClient() {
  const { data: session, status } = useSession();
  const restaurantId = session?.user?.restaurantId;
  const { socket, isConnected } = useSocket(restaurantId);
  const [pendingOrders, setPendingOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isVerifyingPayment, setIsVerifyingPayment] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("");
  const [transactionNumber, setTransactionNumber] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [paymentDetails, setPaymentDetails] = useState(null);


  const fetchAllOrders = useCallback(async () => {
    if (status !== "authenticated" || !restaurantId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const response = await axios.get("/api/cashier/");
      setPendingOrders(response.data);
    } catch (err) {
      console.error(
        "Failed to fetch pending orders from API. Displaying offline orders.",
        err
      );
    } finally {
      setLoading(false);
    }
  }, [status, restaurantId]);

  const handleNewOrder = useCallback((newOrder) => {
    setPendingOrders((prev) => [...prev, newOrder.order]);
  }, []);

  const handleOrderUpdate = useCallback((updatedOrder) => {
    setPendingOrders((prev) => {
      if (
        updatedOrder.order.status === "cancelled" ||
        updatedOrder.order.status === "completed"
      ) {
        return prev.filter((order) => order.id !== updatedOrder.order.id);
      } else {
        return prev.map((order) =>
          order.id === updatedOrder.order.id ? updatedOrder.order : order
        );
      }
    });
  }, []);

  const handleOrderRemove = useCallback((orderId) => {
    setPendingOrders((prev) => prev.filter((order) => order.id !== orderId));
  }, []);

  const handleApprove = useCallback(
    async (orderId) => {
      if (!isConnected) {
        toast.error("You are offline. Cannot approve orders.");
        return;
      }
      try {
        const res = await axios.patch(`/api/order/approve/cashier/${orderId}`);
        if (res.status === 200) {
          const updatedOrder = res.data;
          if (socket && isConnected) {
            socket.emit("order-approved", {
              order: updatedOrder,
              room: restaurantId,
            });
            toast.success("Sent order to kitchen", { duration: 2000 });
          }
          handleOrderRemove(orderId);
        }
      } catch (err) {
        console.error("Error approving order:", err);
        toast.error("Failed to approve order");
      }
    },
    [socket, isConnected, restaurantId, handleOrderRemove]
  );

  const handleCancel = useCallback(
    async (orderId) => {
      if (!isConnected) {
        toast.error("You are offline. Cannot cancel orders.");
        return;
      }
      try {
        const res = await axios.post("/api/order/cancel", { orderId });
        if (res.status === 200) {
          const updatedOrder = res.data;
          toast.success("Order cancelled successfully", { duration: 2000 });
          if (socket && isConnected) {
            socket.emit("order-status-update", {
              order: updatedOrder,
              room: restaurantId,
            });
          }
          handleOrderRemove(orderId);
        }
      } catch (err) {
        console.error("Failed to cancel order:", err);
        toast.error("Failed to cancel order");
      }
    },
    [isConnected, handleOrderRemove]
  );

  // --- Payment Verification Logic ---
  const handleVerifyPayment = async () => {
    if (!paymentMethod || !transactionNumber) {
      toast.error("Please select a method and enter a transaction number.");
      return;
    }
        setPaymentDetails(null); 
    setIsVerifyingPayment(true);

    try {
      const res = await axios.post(
        `https://verifyapi.leulzenebe.pro/verify-${paymentMethod}`,
        { reference: transactionNumber },
        {
          headers: {
            "Content-Type": "application/json",
            "x-api-key": VERIFICATION_API_KEY,
          },
        }
      );
      if (res.data.success) {
        setPaymentDetails(res.data.data);
        toast.success("Payment confirmed successfully!");
      } else {
        setPaymentDetails(null);
        toast.error("Invalid transaction number. Please try again.");
      }
    } catch (error) {
      console.error("Payment verification failed:", error);
      toast.error("Failed to verify payment. Please check your connection.");
    } finally {
      setIsVerifyingPayment(false);
      setTransactionNumber("");
    }
  };

  const handleScan = (result) => {
    if (result && result.length > 0) {
      setTransactionNumber(result[0].rawValue);
      setIsScanning(false);
      toast.success("Transaction number extracted successfully.");
    }
  };

  const handleError = (error) => {
    console.error("Camera access error:", error);
    if (
      error.name === "NotAllowedError" ||
      error.name === "PermissionDeniedError"
    ) {
      toast.error(
        "Camera access denied. Please enable camera permissions in your browser settings."
      );
    } else if (
      error.name === "NotFoundError" ||
      error.name === "OverconstrainedError"
    ) {
      toast.error(
        "No camera found or a suitable camera could not be accessed."
      );
    } else {
      toast.error("An unexpected error occurred while accessing the camera.");
    }
    setIsScanning(false);
  };


  const handleDialogClose = (open) => {
    if (!open) {
      setPaymentDetails(null);
      setPaymentMethod("");
      setTransactionNumber("");
      setIsScanning(false);
    }
  };


  useEffect(() => {
    if (status === "authenticated" && restaurantId) {
      fetchAllOrders();
      const handleOnline = () => fetchAllOrders();
      window.addEventListener("online", handleOnline);
      return () => window.removeEventListener("online", handleOnline);
    }
  }, [status, restaurantId, fetchAllOrders]);

  useEffect(() => {
    if (!socket || !isConnected) return;
    socket.on("order-placed", handleNewOrder);
    socket.on("order-approved", handleOrderUpdate);
    socket.on("order-status-update", handleOrderUpdate);
    return () => {
      socket.off("order-placed", handleNewOrder);
      socket.off("order-approved", handleOrderUpdate);
      socket.off("order-status-update", handleOrderUpdate);
    };
  }, [isConnected, socket, handleNewOrder, handleOrderUpdate]);

  if (loading || status === "loading") {
    return <CashierSkeleton />;
  }

  return (
    <div className="p-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-3xl font-bold text-popover-foreground">
            Cashier Panel
          </h1>
          <span
            className={`flex items-center gap-1 text-sm font-medium ${
              isConnected ? "text-green-600" : "text-red-600"
            }`}
            title={isConnected ? "Online" : "Offline"}
          >
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                isConnected ? "bg-green-500" : "bg-red-500"
              }`}
            />
            {isConnected ? "Online" : "Offline"}
          </span>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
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
                  <SelectItem value="cbe">CBE Birr</SelectItem>
                  <SelectItem value="telebirr">Telebirr</SelectItem>
                  <SelectItem value="abyssinia">Abyssinia Bank</SelectItem>
                  <SelectItem value="dashen">Dashen Bank</SelectItem>
                </SelectContent>
              </Select>
              {paymentMethod && (
                <>
                  <div className="flex items-center gap-2">
                    <Input
                      placeholder="Enter Transaction Number"
                      value={transactionNumber}
                      onChange={(e) => setTransactionNumber(e.target.value)}
                    />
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
                    disabled={isVerifyingPayment || !transactionNumber}
                  >
                    {isVerifyingPayment ? "Verifying..." : "Verify"}
                  </Button>
                  {paymentDetails && (
                    <PaymentDetails details={paymentDetails} />
                  )}
                </>
              )}
            </DialogContent>
          </Dialog>
          <ModeToggle />
          <Link href="/waiter">
            <Button variant="outline" className="flex items-center gap-2">
              <HandPlatter className="h-4 w-4" />
              Waiter Panel
            </Button>
          </Link>
          <Link href={"/cashier/settings"}>
            <Button variant="outline" className="flex items-center gap-2">
              <Settings className="h-4 w-4" />
              Settings
            </Button>
          </Link>
        </div>
      </div>
      <Tabs defaultValue="pending" className="w-full">
        <TabsList className="mb-6">
          <TabsTrigger value="pending">Pending Orders</TabsTrigger>
          <TabsTrigger value="Management">Management</TabsTrigger>
          <TabsTrigger value="Inventory">Inventory</TabsTrigger>
        </TabsList>
        <TabsContent value="pending">
          {pendingOrders.length === 0 ? (
            <p className="text-muted-foreground">No pending orders.</p>
          ) : (
            <CashierCard
              pendingOrders={pendingOrders}
              onApprove={handleApprove}
              onCancel={handleCancel}
            />
          )}
        </TabsContent>
        <TabsContent value="Management">
          <p className="text-muted-foreground">
            Management features will be available soon.
          </p>
        </TabsContent>
        <TabsContent value="Inventory">
          <p className="text-muted-foreground">
            Inventory features will be available soon.
          </p>
        </TabsContent>
      </Tabs>
    </div>
  );
}

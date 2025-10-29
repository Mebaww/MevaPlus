"use client";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import PurchaseList from "@/components/admin/shared/purchases/PurchaseList";
import PurchaseReceive from "@/components/admin/shared/purchases/PurchaseReceive";
import { PlusCircle, PackageCheck, Truck, Search, Edit, Trash2, Phone, Mail, MapPin, Users } from "lucide-react";
import toast from "react-hot-toast";

export default function PurchasesPage() {
  const [data, setData] = useState({
    purchases: [],
    suppliers: [],
    ingredients: [],
    assets: [],
    units: [],
  });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("list");
  const [supplierSearch, setSupplierSearch] = useState("");
  const [showSupplierForm, setShowSupplierForm] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [submittingPurchase, setSubmittingPurchase] = useState(false);
  const [supplierFormData, setSupplierFormData] = useState({
    name: "",
    contactPerson: "",
    email: "",
    phone: "",
    address: "",
  });
  const [formErrors, setFormErrors] = useState({});

  // States for purchase editing
  const [editingPurchase, setEditingPurchase] = useState(null);
  const [isDuplicate, setIsDuplicate] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/admin/inventory/purchase?include=all");
      const result = await response.json();

      if (result.success) {
        setData(result.data);
        console.log(result)
        // If no suppliers exist and user is on receive tab, guide them to suppliers
        if (result.data.suppliers.length === 0 && activeTab === "receive") {
          setActiveTab("suppliers");
        }
      } else {
        console.error("Error fetching data:", result.error);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  };

  // Validation functions
  const validateSupplierForm = () => {
    const errors = {};

    // Name validation (required)
    if (!supplierFormData.name.trim()) {
      errors.name = "Supplier name is required";
    } else if (supplierFormData.name.trim().length < 2) {
      errors.name = "Supplier name must be at least 2 characters long";
    }

    // Email validation (optional but must be valid if provided)
    if (supplierFormData.email && !isValidEmail(supplierFormData.email)) {
      errors.email = "Please enter a valid email address";
    }

    // Phone validation (optional but must be valid if provided)
    if (supplierFormData.phone && !isValidPhone(supplierFormData.phone)) {
      errors.phone = "Please enter a valid phone number";
    }

    // Contact person validation (optional but must be valid if provided)
    if (supplierFormData.contactPerson && supplierFormData.contactPerson.trim().length < 2) {
      errors.contactPerson = "Contact person name must be at least 2 characters long";
    }

    // Address validation (optional but must be valid if provided)
    if (supplierFormData.address && supplierFormData.address.trim().length < 2) {
      errors.address = "Address must be at least 2 characters long";
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const isValidEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const isValidPhone = (phone) => {
    // Basic phone validation - allows numbers, spaces, dashes, parentheses
    const phoneRegex = /^[\+]?[1-9][\d]{0,15}$|^[\+]?[(]?[\d\s\-\(\)]{8,}$/;
    return phoneRegex.test(phone.replace(/[\s\-\(\)]/g, ''));
  };

  // Supplier Management Functions
  const handleCreateSupplier = async (e) => {
    e.preventDefault();
    
    // Validate form
    if (!validateSupplierForm()) {
      toast.error("Please fix the form errors before submitting");
      return;
    }

    try {
      const url = editingSupplier 
        ? `/api/admin/inventory/suppliers/${editingSupplier.id}`
        : "/api/admin/inventory/suppliers";
      
      const method = editingSupplier ? "PATCH" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(supplierFormData),
      });

      const result = await response.json();

      if (result.success) {
        setShowSupplierForm(false);
        setEditingSupplier(null);
        setSupplierFormData({
          name: "",
          contactPerson: "",
          email: "",
          phone: "",
          address: "",
        });
        setFormErrors({});
        toast.success(`Supplier ${editingSupplier ? "updated" : "created"} successfully`);
        fetchData();
      } else {
        toast.error(result.error || `Failed to ${editingSupplier ? "update" : "create"} supplier`);
        console.error("Error saving supplier:", result.error);
      }
    } catch (error) {
      toast.error("Network error: Failed to save supplier");
      console.error("Error saving supplier:", error);
    }
  };

  const handleEditSupplier = (supplier) => {
    setEditingSupplier(supplier);
    setSupplierFormData({
      name: supplier.name,
      contactPerson: supplier.contactPerson || "",
      email: supplier.email || "",
      phone: supplier.phone || "",
      address: supplier.address || "",
    });
    setFormErrors({});
    setShowSupplierForm(true);
  };

  const handleDeleteSupplier = async (supplierId) => {
    if (!confirm("Are you sure you want to delete this supplier? This action cannot be undone.")) return;

    try {
      const response = await fetch(`/api/admin/inventory/suppliers/${supplierId}`, {
        method: "DELETE",
      });

      const result = await response.json();

      if (result.success) {
        toast.success("Supplier deleted successfully");
        fetchData();
      } else {
        toast.error(result.error || "Failed to delete supplier");
        console.error(result.error);
      }
    } catch {
      toast.error("Network error: Failed to delete supplier");
      console.error("Failed to delete supplier");
    }
  };

  const resetSupplierForm = () => {
    setShowSupplierForm(false);
    setEditingSupplier(null);
    setSupplierFormData({
      name: "",
      contactPerson: "",
      email: "",
      phone: "",
      address: "",
    });
    setFormErrors({});
  };

  // Purchase Management Functions
const handleCreateOrUpdatePurchase = async (purchaseData) => {
  // Prevent multiple submissions
  if (submittingPurchase) {
    toast.error("Please wait, purchase is being processed...");
    return { success: false, error: "Already processing purchase" };
  }

  try {
    setSubmittingPurchase(true);

    const url = editingPurchase && !isDuplicate 
      ? `/api/admin/inventory/purchase/${editingPurchase.id}`
      : "/api/admin/inventory/purchase";
    
    const method = editingPurchase && !isDuplicate ? "PUT" : "POST";

    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(purchaseData),
    });

    const result = await response.json();

    if (result.success) {
      setActiveTab("list");
      setEditingPurchase(null);
      setIsDuplicate(false);
      
      // Wait a moment before refreshing to avoid race conditions
      setTimeout(() => {
        fetchData();
      }, 500);
      
      toast.success(result.message || "Purchase processed successfully");
      return { success: true, message: result.message };
    } else {
      toast.error(result.error || "Failed to process purchase");
      return { success: false, error: result.error };
    }
  } catch {
    toast.error("Network error: Failed to process purchase");
    return { success: false, error: "Failed to process purchase" };
  } finally {
    setSubmittingPurchase(false);
  }
};

  const handleDeletePurchase = async (purchaseId) => {
    if (!confirm("Are you sure you want to delete this purchase order? This action cannot be undone.")) {
      return { success: false, error: "Deletion cancelled" };
    }

    try {
      const response = await fetch(`/api/admin/inventory/purchase/${purchaseId}`, {
        method: "DELETE",
      });

      const result = await response.json();

      if (result.success) {
        toast.success("Purchase order deleted successfully");
        fetchData();
        return { success: true, message: result.message };
      } else {
        toast.error(result.error || "Failed to delete purchase order");
        return { success: false, error: result.error };
      }
    } catch {
      toast.error("Network error: Failed to delete purchase order");
      return { success: false, error: "Failed to delete purchase" };
    }
  };

  // Function for editing purchases
  const handleEditPurchase = (purchase, duplicate = false) => {
    setEditingPurchase(purchase);
    setIsDuplicate(duplicate);
    setActiveTab("receive");
  };

  const handleCancelPurchaseEdit = () => {
    setActiveTab("list");
    setEditingPurchase(null);
    setIsDuplicate(false);
  };

  const filteredSuppliers = data.suppliers.filter(supplier =>
    supplier.name.toLowerCase().includes(supplierSearch.toLowerCase()) ||
    supplier.contactPerson?.toLowerCase().includes(supplierSearch.toLowerCase()) ||
    supplier.email?.toLowerCase().includes(supplierSearch.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64 text-lg font-medium">
        Loading purchases...
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6 md:py-10">
      {/* Header */}
      <div className="flex md:flex-row justify-between md:items-center gap-4 mb-6">
        <h1 className="text-2xl md:text-3xl font-bold">Purchase Management</h1>
        
        {activeTab === "suppliers" && (
          <Button onClick={() => setShowSupplierForm(true)}>
            <PlusCircle className="w-4 h-4 mr-2" />
            Add Supplier
          </Button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-3 border-b mb-6">
        {[
          { key: "list", label: `Purchase Orders (${data.purchases.length})`, icon: PackageCheck },
          { key: "receive", label: "Quick Receive", icon: PlusCircle },
          { key: "suppliers", label: `Suppliers (${data.suppliers.length})`, icon: Users },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => {
              setActiveTab(tab.key);
              // Reset edit states when switching tabs
              if (tab.key !== "receive") {
                setEditingPurchase(null);
                setIsDuplicate(false);
              }
            }}
            className={`flex items-center gap-2 px-4 py-2 font-medium transition-colors duration-200 border-b-2 ${
              activeTab === tab.key
                ? "text-popover-foreground border-popover-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Supplier Form Modal */}
      {showSupplierForm && (
        <div className="fixed inset-0 bg-background  flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-md">
            <CardContent className="p-6">
              <h2 className="text-xl font-bold mb-4">
                {editingSupplier ? "Edit Supplier" : "Add New Supplier"}
              </h2>
              <form onSubmit={handleCreateSupplier} className="space-y-4">
                <div>
                  <Input
                    placeholder="Supplier Name *"
                    value={supplierFormData.name}
                    onChange={(e) => {
                      setSupplierFormData({...supplierFormData, name: e.target.value});
                      if (formErrors.name) setFormErrors({...formErrors, name: ""});
                    }}
                    className={formErrors.name ? "border-red-500" : ""}
                    required
                  />
                  {formErrors.name && (
                    <p className="text-red-500 text-sm mt-1">{formErrors.name}</p>
                  )}
                </div>

                <div>
                  <Input
                    placeholder="Contact Person"
                    value={supplierFormData.contactPerson}
                    onChange={(e) => {
                      setSupplierFormData({...supplierFormData, contactPerson: e.target.value});
                      if (formErrors.contactPerson) setFormErrors({...formErrors, contactPerson: ""});
                    }}
                    className={formErrors.contactPerson ? "border-red-500" : ""}
                  />
                  {formErrors.contactPerson && (
                    <p className="text-red-500 text-sm mt-1">{formErrors.contactPerson}</p>
                  )}
                </div>

                <div>
                  <Input
                    placeholder="Email"
                    type="email"
                    value={supplierFormData.email}
                    onChange={(e) => {
                      setSupplierFormData({...supplierFormData, email: e.target.value});
                      if (formErrors.email) setFormErrors({...formErrors, email: ""});
                    }}
                    className={formErrors.email ? "border-red-500" : ""}
                  />
                  {formErrors.email && (
                    <p className="text-red-500 text-sm mt-1">{formErrors.email}</p>
                  )}
                </div>

                <div>
                  <Input
                    placeholder="Phone"
                    value={supplierFormData.phone}
                    onChange={(e) => {
                      setSupplierFormData({...supplierFormData, phone: e.target.value});
                      if (formErrors.phone) setFormErrors({...formErrors, phone: ""});
                    }}
                    className={formErrors.phone ? "border-red-500" : ""}
                  />
                  {formErrors.phone && (
                    <p className="text-red-500 text-sm mt-1">{formErrors.phone}</p>
                  )}
                </div>

                <div>
                  <Input
                    placeholder="Address"
                    value={supplierFormData.address}
                    onChange={(e) => {
                      setSupplierFormData({...supplierFormData, address: e.target.value});
                      if (formErrors.address) setFormErrors({...formErrors, address: ""});
                    }}
                    className={formErrors.address ? "border-red-500" : ""}
                  />
                  {formErrors.address && (
                    <p className="text-red-500 text-sm mt-1">{formErrors.address}</p>
                  )}
                </div>
               
                <div className="flex gap-2 pt-4">
                  <Button type="submit" className="flex-1">
                    {editingSupplier ? "Update" : "Create"} Supplier
                  </Button>
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={resetSupplierForm}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Content */}
      <Card className="shadow-sm">
        <CardContent className="p-4 md:p-6">
          {/* Purchase List Tab */}
          {activeTab === "list" && (
            <PurchaseList
              purchases={data.purchases}
              onDelete={handleDeletePurchase}
              onEdit={handleEditPurchase}
            />
          )}

          {/* Quick Receive Tab */}
          {activeTab === "receive" && (
            <div>
              {data.suppliers.length === 0 ? (
                <div className="text-center py-10">
                  <Users className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-xl font-bold mb-2">No Suppliers Found</h3>
                  <p className="text-muted-foreground mb-6">
                    You need to add suppliers before you can create purchase orders.
                  </p>
                  <Button onClick={() => setActiveTab("suppliers")}>
                    <PlusCircle className="w-4 h-4 mr-2" />
                    Add Your First Supplier
                  </Button>
                </div>
              ) : (
                <PurchaseReceive
                  ingredients={data.ingredients}
                  assets={data.assets}
                  units={data.units}
                  suppliers={data.suppliers}
                  onSubmit={handleCreateOrUpdatePurchase}
                  onCancel={handleCancelPurchaseEdit}
                  editPurchase={editingPurchase}
                  isDuplicate={isDuplicate}
                />
              )}
            </div>
          )}

          {/* Suppliers Tab */}
          {activeTab === "suppliers" && (
            <div className="p-6">
              {/* Suppliers Header */}
              <div className="flex flex-col md:flex-row justify-between md:items-center gap-4 mb-6">
                <h2 className="text-xl md:text-2xl font-bold text-foreground flex items-center gap-2">
                  <Users className="w-6 h-6 text-[#F0B949]" />
                  Supplier Management
                </h2>
                
                {/* Search */}
                <div className="relative max-w-md">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                  <Input
                    placeholder="Search suppliers..."
                    value={supplierSearch}
                    onChange={(e) => setSupplierSearch(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>

              {/* Suppliers Grid */}
              {filteredSuppliers.length > 0 ? (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {filteredSuppliers.map((supplier) => (
                    <Card key={supplier.id} className="hover:shadow-md transition-shadow">
                      <CardContent className="p-6">
                        <div className="flex justify-between items-start mb-4">
                          <h3 className="font-bold text-lg">{supplier.name}</h3>
                          <div className="flex gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEditSupplier(supplier)}
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteSupplier(supplier.id)}
                            >
                              <Trash2 className="w-4 h-4 text-destructive" />
                            </Button>
                          </div>
                        </div>

                        <div className="space-y-2 text-sm text-muted-foreground">
                          {supplier.contactPerson && (
                            <div className="flex items-center gap-2">
                              <span className="font-medium">Contact:</span>
                              {supplier.contactPerson}
                            </div>
                          )}
                          {supplier.email && (
                            <div className="flex items-center gap-2">
                              <Mail className="w-4 h-4" />
                              {supplier.email}
                            </div>
                          )}
                          {supplier.phone && (
                            <div className="flex items-center gap-2">
                              <Phone className="w-4 h-4" />
                              {supplier.phone}
                            </div>
                          )}
                          {supplier.address && (
                            <div className="flex items-center gap-2">
                              <MapPin className="w-4 h-4" />
                              {supplier.address}
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : data.suppliers.length === 0 ? (
                <div className="text-center py-10">
                  <Users className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-xl font-bold mb-2">No Suppliers Yet</h3>
                  <p className="text-muted-foreground mb-6">
                    Add your first supplier to start creating purchase orders.
                  </p>
                  <Button onClick={() => setShowSupplierForm(true)}>
                    <PlusCircle className="w-4 h-4 mr-2" />
                    Add Your First Supplier
                  </Button>
                </div>
              ) : (
                <div className="text-center py-10 text-muted-foreground">
                  No suppliers match your search.
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
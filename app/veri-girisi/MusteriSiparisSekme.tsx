"use client";

import { ListeModuContext } from "@/components/ListeModuContext";
import CustomerOrdersPage from "@/app/customer-orders/page";

export default function MusteriSiparisSekme() {
  return (
    <ListeModuContext.Provider value="son10">
      <CustomerOrdersPage />
    </ListeModuContext.Provider>
  );
}

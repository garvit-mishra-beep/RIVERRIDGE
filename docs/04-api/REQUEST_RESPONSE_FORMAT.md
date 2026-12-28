# REQUEST_RESPONSE_FORMAT — Concrete JSON Request & Response Examples

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/04-api/REQUEST_RESPONSE_FORMAT.md`  
> **Requirement Traceability:** Section 13

---

## 1. Checkout Submission Flow

### 1.1 Request Payload (`POST /api/v1/customer/checkout/submit`)
```json
{
  "deliveryAddressId": "addr_01HJ8W8Z1Q9PZ",
  "shippingMethod": "STANDARD",
  "couponCode": "FESTIVE10",
  "paymentMethod": "UPI",
  "items": [
    {
      "variantId": "var_sh_oxf_wht_m",
      "quantity": 1
    },
    {
      "variantId": "var_tr_plt_blk_32",
      "quantity": 1
    }
  ]
}
```

### 1.2 Success Response (`201 Created`)
```json
{
  "success": true,
  "data": {
    "orderId": "ord_01HJ8W8Z1Q9PZ",
    "orderReference": "#RR-1042",
    "status": "CONFIRMED",
    "paymentStatus": "PAID",
    "pricing": {
      "subtotalMinor": 778000,
      "discountMinor": 77800,
      "shippingMinor": 0,
      "totalMinor": 700200,
      "currency": "INR",
      "displayTotal": "₹7,002.00"
    },
    "deliveryEstimate": "2026-11-28T18:30:00.000Z",
    "reservationId": "res_01HJ8W8Z1Q9PZ"
  },
  "meta": {
    "timestamp": "2026-11-25T12:30:00.000Z",
    "requestId": "req_01HJ8W8Z1Q9PZ"
  }
}
```

---

## 2. Worker Stock Transfer Payload

### 2.1 Request Payload (`POST /api/v1/worker/inventory/transfers`)
```json
{
  "variantId": "var_sh_oxf_wht_m",
  "warehouseId": "wh_central",
  "sourcePool": "SHARED",
  "destinationPool": "ONLINE",
  "quantity": 50,
  "reason": "Reallocating shared reserve to cover online weekend festival campaign"
}
```

### 2.2 Success Response (`200 OK`)
```json
{
  "success": true,
  "data": {
    "transferId": "trf_01HJ8W8Z1Q9PZ",
    "variantId": "var_sh_oxf_wht_m",
    "updatedBalances": {
      "onlineOnHand": 290,
      "wholesaleOnHand": 140,
      "sharedOnHand": 50,
      "totalPhysicalOnHand": 480
    }
  },
  "meta": {
    "timestamp": "2026-11-25T12:35:00.000Z",
    "requestId": "req_01HJ8W8Z1Q9PZ"
  }
}
```

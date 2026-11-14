# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React + TypeScript frontend with Vite and React Router, explicitly selected by the user on 14 November 2026. The original prototype was migrated while preserving the Common design. Backend services remain future implementation work.

## Product Purpose

The user is building a fullstack ecommerce learning project and requested a practically ready frontend so they can focus on backend implementation. The quality bar is a distinctive, coherent interface across shopping, account and store management tasks.

## Users

The future platform serves shoppers across multiple product categories. Exact audience, geography, and commercial positioning remain undecided.

## Capabilities and Constraints

The user confirmed one retailer across multiple categories with sandbox payments. The React frontend covers discovery, catalogue, product detail, saved items, bag, checkout, identity/account/order-service interfaces and store management. These use synthetic demo actions; real authentication, inventory authority, payment processing, tax, shipping integrations and durable orders require the future backend.

## Evidence on Hand

Common is the established project design, with recorded typography, palette, assets and provenance. Product names, prices, stock labels and policies are illustrative content, not claims about a real business.

## Planned Backend Scope

Confirmed during product planning on 9 November 2026: this is a personal student/portfolio side project for one retailer selling across multiple categories, with sandbox payments for the first complete version. It is not a marketplace with independent sellers.

The proposed future stories and acceptance criteria are recorded in `docs/PRODUCT_BACKLOG.md`, with a structured companion in `docs/backlog.json`. Account-based checkout, a single currency/region, manual fulfillment and the other proposed policies are PM recommendations to review before implementation. These documents do not change the current prototype into a working backend or establish a technology stack.

The subsequent extraction is in `docs/FEATURES.md`, with the ordered feature-level plan in `docs/superpowers/plans/2026-11-09-common-backend.md`. Non-feature requirements and governing business rules are tracked separately in `docs/REQUIREMENTS_REGISTER.md`; their separation does not defer their implementation. `docs/implementation-map.json` preserves criterion-level source traceability. A stack-specific code plan follows the implementation choices in that plan's Gate 0.

On 10 November 2026 the user requested an Amazon-clone learning direction, an implementation order and student stack suggestions. `docs/STUDENT_IMPLEMENTATION_GUIDE.md` recommends React/Vite, TypeScript, Express and PostgreSQL, with supporting tools, stage demonstrations and alternatives. It retains the confirmed single-retailer/sandbox scope. These are recommendations, not installed dependencies or user-confirmed vendor/product-policy choices; the 30-minute hold adjustment proposed there must be reconciled with source policies before implementation.

## Product Principles

- Multiple categories should belong to a coherent shopping experience.
- Shopping actions must remain clear and familiar while the visual identity has personality.
- Responsive screens and explicit recovery states should make backend integration straightforward.

## Frontend completion scope (14 November 2026)

Shopping, checkout/payment states, customer auth/account/order/service screens and administrative catalogue/inventory/order/refund/merchandising screens are implemented as a React demo with typed actions and synthetic in-memory state. Only bag/favorite selections persist; no real authentication, messages, payments or shipments occur. See docs/FRONTEND_HANDOFF.md and docs/FRONTEND_VALIDATION.md for coverage and verification. Real backend authority remains outstanding.

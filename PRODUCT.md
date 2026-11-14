# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React + TypeScript frontend with Vite and React Router, explicitly selected by the user on 14 November 2026. The original prototype was migrated while preserving the Common design. Backend services remain future implementation work.

## Product Purpose

The user plans to build a fullstack ecommerce side project and requests a potential UI before development begins. The explicit quality bar is exceptional visual design without a typical generated-site appearance.

## Users

The future platform serves shoppers across multiple product categories. Exact audience, geography, and commercial positioning remain undecided.

## Capabilities and Constraints

The user confirmed the platform should encompass multiple categories. The concept demonstrates discovery, category browsing, search, product detail, saved items, a shopping bag, and a simulated checkout. Backend, accounts, inventory, payment processing, tax, shipping integrations, and actual order submission are outside this UI concept.

## Evidence on Hand

No existing application, brand assets, catalogue, or commercial data. Common is a proposed brand. All product names, prices, stock labels, and policies in the prototype are illustrative design content, not claims about a real business.

## Planned Backend Scope

Confirmed during product planning on 9 November 2026: this is a personal student/portfolio side project for one retailer selling across multiple categories, with sandbox payments for the first complete version. It is not a marketplace with independent sellers.

The proposed future stories and acceptance criteria are recorded in `docs/PRODUCT_BACKLOG.md`, with a structured companion in `docs/backlog.json`. Account-based checkout, a single currency/region, manual fulfillment and the other proposed policies are PM recommendations to review before implementation. These documents do not change the current prototype into a working backend or establish a technology stack.

The subsequent extraction is in `docs/FEATURES.md`, with the ordered feature-level plan in `docs/superpowers/plans/2026-11-09-common-backend.md`. Non-feature requirements and governing business rules are tracked separately in `docs/REQUIREMENTS_REGISTER.md`; their separation does not defer their implementation. `docs/implementation-map.json` preserves criterion-level source traceability. A stack-specific code plan follows the implementation choices in that plan's Gate 0.

On 10 November 2026 the user requested an Amazon-clone learning direction, an implementation order and student stack suggestions. `docs/STUDENT_IMPLEMENTATION_GUIDE.md` recommends React/Vite, TypeScript, Express and PostgreSQL, with supporting tools, stage demonstrations and alternatives. It retains the confirmed single-retailer/sandbox scope. These are recommendations, not installed dependencies or user-confirmed vendor/product-policy choices; the 30-minute hold adjustment proposed there must be reconciled with source policies before implementation.

## Product Principles

- Multiple categories should belong to a coherent shopping experience.
- Shopping actions must remain clear and familiar while the visual identity has personality.
- A responsive interactive prototype should allow the user to judge the concept before committing to a stack.

## Frontend completion scope (14 November 2026)

The user requested a practically ready frontend to focus on backend work afterward. Shopping, checkout/payment states, customer auth/account/order/service screens and administrative catalogue/inventory/order/refund/merchandising screens are now implemented as a React demo with typed actions and synthetic in-memory state. Only bag/favorite selections persist; no real authentication, messages, payments or shipments occur. See docs/FRONTEND_HANDOFF.md and docs/FRONTEND_VALIDATION.md for current coverage and verification. Earlier prototype-only descriptions above are historical scope; real backend authority remains outstanding.

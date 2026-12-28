-- Phase 09 Incremental Migration 1: Extend ProductStatus Enum
ALTER TYPE "ProductStatus" ADD VALUE IF NOT EXISTS 'PENDING_APPROVAL';
ALTER TYPE "ProductStatus" ADD VALUE IF NOT EXISTS 'UNPUBLISHED';

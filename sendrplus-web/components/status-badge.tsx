import { Badge } from "@/components/ui/badge";
import type {
  ApiKeyEnvironment,
  DisputeStatus,
  KycReviewStatus,
  MessageDeliveryStatus,
  SenderIdStatus,
} from "@/lib/types";

const reviewToneMap: Record<SenderIdStatus | KycReviewStatus, "warning" | "success" | "danger"> = {
  pending: "warning",
  approved: "success",
  rejected: "danger",
};

export function ReviewStatusBadge({ status }: { status: SenderIdStatus | KycReviewStatus }) {
  return <Badge tone={reviewToneMap[status]}>{status}</Badge>;
}

const deliveryToneMap: Record<MessageDeliveryStatus, "neutral" | "brand" | "success" | "danger"> = {
  queued: "neutral",
  sent: "brand",
  delivered: "success",
  failed: "danger",
};

export function DeliveryStatusBadge({ status }: { status: MessageDeliveryStatus }) {
  return <Badge tone={deliveryToneMap[status]}>{status}</Badge>;
}

export function EnvironmentBadge({ environment }: { environment: ApiKeyEnvironment }) {
  return <Badge tone={environment === "live" ? "brand" : "neutral"}>{environment}</Badge>;
}

const disputeToneMap: Record<DisputeStatus, "warning" | "brand" | "success"> = {
  submitted: "warning",
  under_review: "brand",
  resolved: "success",
};

export function DisputeStatusBadge({ status }: { status: DisputeStatus }) {
  return <Badge tone={disputeToneMap[status]}>{status.replace("_", " ")}</Badge>;
}

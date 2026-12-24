import "@typespec/http";

using Http;

@service(#{ title: "Call calendar API" })
@server("/api", "Same origin as the frontend")
namespace CallCalendar;

/** The format of every API error. It never contains internal details. */
@error
model ApiError {
  error: string;
}

model HealthOk {
  status: "ok";
  database: "up";
}

model HealthError {
  status: "error";
  database: "down";
}

// Not used by the operation below: it gives both apps one type and schema for either status code.
@discriminated(#{ envelope: "none", discriminatorPropertyName: "status" })
union HealthResponse {
  ok: HealthOk,
  error: HealthError,
}

enum SlotStatus {
  free,
  taken,
}

model Slot {
  startsAt: utcDateTime;
  status: SlotStatus;
}

/** Every slot of the booking window in chronological order. */
model SlotList {
  /** IANA name of the time zone in which dates and times are shown to everyone. */
  ownerTimeZone: string;

  slotDurationMinutes: int32;
  slots: Slot[];
}

/** Lists free and taken slots of the booking window, without any guest data. */
@route("/slots")
@get
op listSlots(): SlotList | ApiError;

/** Reports whether the service and its database work. */
@route("/health")
@get
op getHealth():
  | {
      @statusCode _: 200;
      @body body: HealthOk;
    }
  | {
      @statusCode _: 503;
      @body body: HealthError;
    }
  | ApiError;

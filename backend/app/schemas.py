from datetime import datetime
from typing import Optional, List, Literal
from ipaddress import ip_address
from pydantic import BaseModel, Field, EmailStr, ConfigDict, field_validator, model_validator


class StrictInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=False, hide_input_in_errors=True)

Role = Literal["admin", "analyst", "viewer"]
Severity = Literal["low", "medium", "high", "critical"]

def clean_text(value: str | None):
    if value is None:
        return value
    if any(ord(c) < 32 and c not in "\n\r\t" for c in value) or "\x7f" in value:
        raise ValueError("Invalid control characters")
    return value.strip()

# ============== User Schemas ==============
class UserBase(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    email: str = Field(..., max_length=120)


class UserCreate(StrictInput):
    username: str = Field(min_length=3, max_length=50, pattern=r"^[a-zA-Z0-9_.-]+$")
    email: EmailStr = Field(max_length=120)
    password: str = Field(min_length=12, max_length=128)
    role: Role = "viewer"


class UserLogin(StrictInput):
    username: str = Field(min_length=1, max_length=50, pattern=r"^[a-zA-Z0-9_.-]+$")
    password: str = Field(min_length=1, max_length=128)


class UserResponse(UserBase):
    id: int
    role: str
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    expires_in: int
    token_type: str = "bearer"


# ============== Log Schemas ==============
class LogBase(BaseModel):
    timestamp: Optional[datetime] = None
    source_ip: Optional[str] = None
    dest_ip: Optional[str] = None
    source_port: Optional[int] = None
    dest_port: Optional[int] = None
    protocol: Optional[str] = None
    action: Optional[str] = None
    severity: str = "info"
    raw_log: str


class LogCreate(LogBase, StrictInput):
    source_ip: Optional[str] = Field(None, max_length=45)
    dest_ip: Optional[str] = Field(None, max_length=45)
    source_port: Optional[int] = Field(None, ge=0, le=65535, strict=True)
    dest_port: Optional[int] = Field(None, ge=0, le=65535, strict=True)
    protocol: Optional[str] = Field(None, max_length=20)
    action: Optional[str] = Field(None, max_length=100)
    severity: Literal["info", "warning", "high", "critical"] = "info"
    raw_log: str = Field(min_length=1, max_length=15000)

    @field_validator("source_ip", "dest_ip")
    @classmethod
    def validate_ip(cls, value):
        return str(ip_address(value)) if value is not None else None

    @field_validator("protocol", "action")
    @classmethod
    def validate_text(cls, value):
        return clean_text(value)

    @field_validator("raw_log")
    @classmethod
    def raw_bytes(cls, value):
        if len(value.encode("utf-8")) > 60000 or "\x00" in value:
            raise ValueError("Invalid log content")
        return value


class LogResponse(LogBase):
    id: int
    parsed_data: Optional[dict] = None
    created_at: datetime

    class Config:
        from_attributes = True


class LogListResponse(BaseModel):
    logs: List[LogResponse]
    total: int
    page: int
    per_page: int


# ============== Alert Schemas ==============
class AlertBase(BaseModel):
    title: str = Field(..., max_length=255)
    description: Optional[str] = None
    severity: str = Field(default="medium")  # low, medium, high, critical
    source_log_id: Optional[int] = None
    assigned_to: Optional[int] = None


class AlertCreate(AlertBase, StrictInput):
    title: str = Field(min_length=1, max_length=255)
    description: Optional[str] = Field(None, max_length=10000)
    severity: Severity = "medium"
    assigned_to: Optional[int] = Field(None, gt=0, le=2147483647, strict=True)
    source_log_id: Optional[int] = Field(None, gt=0, le=2147483647, strict=True)

    @field_validator("title", "description", mode="before")
    @classmethod
    def validate_text(cls, value):
        return clean_text(value) if isinstance(value, str) else value



class AlertResponse(AlertBase):
    id: int
    status: str  # open, acknowledged, resolved
    created_at: datetime
    resolved_at: Optional[datetime] = None
    username: Optional[str] = None
    log: Optional[dict] = None

    class Config:
        from_attributes = True


class AlertStatusUpdate(StrictInput):
    status: Literal["open", "acknowledged", "resolved"]
    assigned_to: Optional[int] = Field(None, gt=0, le=2147483647, strict=True)


class AlertSummaryResponse(BaseModel):
    total: int
    open: int
    acknowledged: int
    resolved: int


# ============== Incident Schemas ==============
class IncidentBase(BaseModel):
    title: str = Field(..., max_length=255)
    description: Optional[str] = None
    severity: str = Field(default="medium")  # low, medium, high, critical
    assigned_to: Optional[int] = None


class IncidentCreate(IncidentBase, StrictInput):
    title: str = Field(min_length=1, max_length=255)
    description: Optional[str] = Field(None, max_length=10000)
    severity: Severity = "medium"
    assigned_to: Optional[int] = Field(None, gt=0, le=2147483647, strict=True)

    @field_validator("title", "description", mode="before")
    @classmethod
    def validate_text(cls, value):
        return clean_text(value) if isinstance(value, str) else value



class IncidentResponse(IncidentBase):
    id: int
    status: str  # new, investigating, contained, resolved
    username: Optional[str] = None
    created_at: datetime
    resolved_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class IncidentStatusUpdate(StrictInput):
    status: Literal["new", "investigating", "contained", "resolved"]
    assigned_to: Optional[int] = Field(None, gt=0, le=2147483647, strict=True)


# ============== Threat Detection Schemas ==============
class AlertRuleBase(BaseModel):
    name: str = Field(..., max_length=255)
    condition_field: str = Field(..., max_length=50)
    operator: str = Field(..., max_length=20)  # equals, contains, greater_than, less_than, regex
    value: str = Field(..., max_length=255)
    severity: str = Field(default="medium")
    enabled: bool = True


class AlertRuleCreate(AlertRuleBase, StrictInput):
    name: str = Field(min_length=1, max_length=220)
    condition_field: Literal["source_ip", "dest_ip", "source_port", "dest_port", "action", "protocol", "severity", "raw_log"]
    operator: Literal["equals", "contains", "greater_than", "less_than"]
    value: str = Field(min_length=1, max_length=255)
    severity: Severity = "medium"
    enabled: bool = True

    @field_validator("name", "value", mode="before")
    @classmethod
    def validate_text(cls, value):
        return clean_text(value) if isinstance(value, str) else value

    @model_validator(mode="after")
    def numeric_rule(self):
        if self.operator in {"greater_than", "less_than"}:
            if self.condition_field not in {"source_port", "dest_port"}:
                raise ValueError("Numeric operators require a port field")
            if not self.value.isascii() or not self.value.isdecimal() or not 0 <= int(self.value) <= 65535:
                raise ValueError("Invalid numeric rule value")
        return self

class RuleToggle(StrictInput):
    enabled: bool = Field(strict=True)


class AlertRuleResponse(AlertRuleBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True


class ThreatDetectionResult(BaseModel):
    matched: bool
    rule_name: str
    alert_severity: str
    alert_title: str
    alert_description: str


# ============== Dashboard Schemas ==============
class DashboardSummaryResponse(BaseModel):
    total_logs: int
    total_alerts: int
    open_alerts: int
    critical_alerts: int
    total_incidents: int
    active_incidents: int
    threats_detected: int
    logs_by_severity: dict
    alerts_by_severity: dict


class DashboardLogsTrendResponse(BaseModel):
    date: str
    count: int


class DashboardAlertTrendResponse(BaseModel):
    date: str
    count: int


class DashboardTopIPResponse(BaseModel):
    source_ip: str
    count: int


class HealthResponse(BaseModel):
    status: str
    timestamp: str

class AlertListResponse(BaseModel):
    alerts: List[AlertResponse]
    total: int
    page: int
    per_page: int

class IncidentListResponse(BaseModel):
    incidents: List[IncidentResponse]
    total: int
    page: int
    per_page: int

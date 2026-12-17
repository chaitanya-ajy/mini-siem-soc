from datetime import datetime
import re
from typing import Optional, List, Literal
from pydantic import BaseModel, Field, EmailStr, field_validator

_CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_UNSAFE_REGEX_RE = re.compile(r"(\([^)]*[+*][^)]*\)[+*?{])|([+*]\s*[+*])")
_USERNAME_RE = re.compile(r"^[a-zA-Z0-9_.-]{3,50}$")


def _clean_text(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    return _CONTROL_CHARS_RE.sub("", value).strip()


# ============== User Schemas ==============
class UserBase(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    email: EmailStr = Field(..., max_length=120)

    @field_validator("username")
    @classmethod
    def validate_username(cls, v: str) -> str:
        cleaned = _clean_text(v) or ""
        if not _USERNAME_RE.match(cleaned):
            raise ValueError("Username may only contain letters, digits, '.', '_' and '-'")
        return cleaned


class UserCreate(UserBase):
    password: str = Field(..., min_length=8, max_length=72)

    @field_validator("password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        if len(v.encode("utf-8")) > 72:
            raise ValueError("Password must not exceed 72 bytes")
        if not re.search(r"[A-Za-z]", v) or not re.search(r"\d", v):
            raise ValueError("Password must contain at least one letter and one number")
        return v


class UserLogin(BaseModel):
    username: str = Field(..., min_length=1, max_length=50)
    password: str = Field(..., min_length=1, max_length=72)


class RefreshTokenRequest(BaseModel):
    refresh_token: str = Field(..., min_length=10, max_length=2048)


class UserResponse(BaseModel):
    id: int
    username: str
    email: str
    role: str
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class TokenPayload(BaseModel):
    sub: Optional[str] = None
    exp: Optional[int] = None
    role: Optional[str] = None


# ============== Log Schemas ==============
LogSeverity = Literal["info", "warning", "high", "critical"]
SeverityLevel = Literal["low", "medium", "high", "critical"]
AlertStatus = Literal["open", "acknowledged", "resolved"]
IncidentStatus = Literal["new", "investigating", "contained", "resolved"]
RuleField = Literal[
    "source_ip", "dest_ip", "source_port", "dest_port",
    "protocol", "action", "severity", "raw_log"
]
RuleOperator = Literal["equals", "contains", "regex", "greater_than", "less_than"]


class LogBase(BaseModel):
    timestamp: Optional[datetime] = None
    source_ip: Optional[str] = Field(default=None, max_length=45)
    dest_ip: Optional[str] = Field(default=None, max_length=45)
    source_port: Optional[int] = Field(default=None, ge=0, le=65535)
    dest_port: Optional[int] = Field(default=None, ge=0, le=65535)
    protocol: Optional[str] = Field(default=None, max_length=20)
    action: Optional[str] = Field(default=None, max_length=100)
    severity: LogSeverity = "info"
    raw_log: str = Field(..., min_length=1, max_length=10000)

    @field_validator("source_ip", "dest_ip", "protocol", "action", "raw_log")
    @classmethod
    def sanitize_strings(cls, v: Optional[str]) -> Optional[str]:
        return _clean_text(v)


class LogCreate(LogBase):
    pass


class LogResponse(BaseModel):
    id: int
    timestamp: Optional[datetime] = None
    source_ip: Optional[str] = None
    dest_ip: Optional[str] = None
    source_port: Optional[int] = None
    dest_port: Optional[int] = None
    protocol: Optional[str] = None
    action: Optional[str] = None
    severity: str = "info"
    raw_log: str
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
    title: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = Field(default=None, max_length=2000)
    severity: SeverityLevel = "medium"
    source_log_id: Optional[int] = None
    assigned_to: Optional[int] = None

    @field_validator("title", "description")
    @classmethod
    def sanitize_alert_text(cls, v: Optional[str]) -> Optional[str]:
        return _clean_text(v)


class AlertCreate(AlertBase):
    pass


class AlertResponse(BaseModel):
    id: int
    title: str
    description: Optional[str] = None
    severity: str
    source_log_id: Optional[int] = None
    assigned_to: Optional[int] = None
    status: str
    created_at: datetime
    resolved_at: Optional[datetime] = None
    username: Optional[str] = None
    log: Optional[dict] = None

    class Config:
        from_attributes = True


class AlertStatusUpdate(BaseModel):
    status: AlertStatus
    assigned_to: Optional[int] = None


class AlertSummaryResponse(BaseModel):
    total: int
    open: int
    acknowledged: int
    resolved: int


class AlertListResponse(BaseModel):
    alerts: List[AlertResponse]
    total: int
    page: int
    per_page: int


# ============== Incident Schemas ==============
class IncidentBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = Field(default=None, max_length=4000)
    severity: SeverityLevel = "medium"
    assigned_to: Optional[int] = None

    @field_validator("title", "description")
    @classmethod
    def sanitize_incident_text(cls, v: Optional[str]) -> Optional[str]:
        return _clean_text(v)


class IncidentCreate(IncidentBase):
    pass


class IncidentResponse(BaseModel):
    id: int
    title: str
    description: Optional[str] = None
    severity: str
    assigned_to: Optional[int] = None
    status: str
    username: Optional[str] = None
    created_at: datetime
    resolved_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class IncidentStatusUpdate(BaseModel):
    status: IncidentStatus
    assigned_to: Optional[int] = None


class IncidentListResponse(BaseModel):
    incidents: List[IncidentResponse]
    total: int
    page: int
    per_page: int


# ============== Threat Detection Schemas ==============
class AlertRuleBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    condition_field: RuleField
    operator: RuleOperator
    value: str = Field(..., min_length=1, max_length=200)
    severity: SeverityLevel = "medium"
    enabled: bool = True

    @field_validator("name", "value")
    @classmethod
    def sanitize_rule_text(cls, v: str) -> str:
        cleaned = _clean_text(v) or ""
        if not cleaned:
            raise ValueError("Field cannot be empty")
        return cleaned


class AlertRuleCreate(AlertRuleBase):
    @field_validator("value")
    @classmethod
    def validate_safe_regex(cls, v: str, info) -> str:
        if info.data.get("operator") == "regex":
            if _UNSAFE_REGEX_RE.search(v):
                raise ValueError("Unsafe regex pattern (nested quantifiers are disallowed)")
            try:
                re.compile(v)
            except re.error as exc:
                raise ValueError(f"Invalid regex pattern: {exc}") from exc
        return v


class AlertRuleResponse(BaseModel):
    id: int
    name: str
    condition_field: str
    operator: str
    value: str
    severity: str
    enabled: bool
    created_at: datetime

    class Config:
        from_attributes = True


class AlertRuleToggle(BaseModel):
    enabled: Optional[bool] = None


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
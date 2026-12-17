from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from typing import List, Dict, Any, Optional

from .. import database
from ..models import AlertRule, User
from ..schemas import AlertRuleCreate, AlertRuleResponse, AlertRuleToggle, ThreatDetectionResult
from ..services.threat_detector import analyze_log, detect_threats_for_log
from .auth import get_current_user, require_roles

router = APIRouter()


@router.get("/rules", response_model=List[AlertRuleResponse])
async def get_detection_rules(
    db: AsyncSession = Depends(database.get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(AlertRule).order_by(AlertRule.created_at.desc()))
    rules = result.scalars().all()
    return rules


@router.post("/rules", response_model=AlertRuleResponse, status_code=status.HTTP_201_CREATED)
async def create_detection_rule(
    rule: AlertRuleCreate,
    db: AsyncSession = Depends(database.get_db),
    current_user: User = Depends(require_roles("admin")),
):
    db_rule = AlertRule(**rule.model_dump())
    db.add(db_rule)
    await db.commit()
    await db.refresh(db_rule)
    return db_rule


@router.delete("/rules", status_code=status.HTTP_204_NO_CONTENT)
async def delete_detection_rule(
    rule_id: int = Query(...),
    db: AsyncSession = Depends(database.get_db),
    current_user: User = Depends(require_roles("admin")),
):
    result = await db.execute(select(AlertRule).where(AlertRule.id == rule_id))
    rule = result.scalars().first()
    if not rule:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rule not found")
    await db.delete(rule)
    await db.commit()
    return None


@router.post("/rules/{rule_id}/toggle", response_model=AlertRuleResponse)
async def toggle_detection_rule(
    rule_id: int,
    payload: Optional[AlertRuleToggle] = None,
    db: AsyncSession = Depends(database.get_db),
    current_user: User = Depends(require_roles("admin")),
):
    result = await db.execute(select(AlertRule).where(AlertRule.id == rule_id))
    rule = result.scalars().first()
    if not rule:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rule not found")
    rule.enabled = payload.enabled if payload and payload.enabled is not None else not rule.enabled
    await db.commit()
    await db.refresh(rule)
    return rule


@router.get("/sample")
async def get_sample_threats(current_user: User = Depends(get_current_user)):
    """Returns sample threat detection for demonstration."""
    sample_logs = [
        {
            'source_ip': '192.168.1.100',
            'dest_ip': '10.0.0.5',
            'action': 'failed password',
            'severity': 'high',
            'raw_log': 'Failed password for invalid user admin from 192.168.1.100 port 22 ssh2'
        },
        {
            'source_ip': '203.0.113.50',
            'dest_ip': '10.0.0.5',
            'action': 'denied',
            'severity': 'high',
            'raw_log': 'Port scan detected from 203.0.113.50 - attempting ports 22, 80, 443, 3306'
        },
        {
            'source_ip': '198.51.100.10',
            'dest_ip': '10.0.0.5',
            'action': 'injection',
            'severity': 'critical',
            'raw_log': "SELECT * FROM users WHERE username='admin' OR 1=1-- DROP TABLE users;"
        }
    ]

    results = []
    for log_data in sample_logs:
        threats = analyze_log(log_data, None)
        for threat in threats:
            results.append({
                "matched": threat["matched"],
                "rule_name": threat["rule_name"],
                "alert_severity": threat["alert_severity"],
                "alert_title": threat["alert_title"],
                "alert_description": threat["alert_description"]
            })

    return {"sample_threats": results}
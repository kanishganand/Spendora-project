"""
SPENDORA Django Models Blueprint (MySQL backend ready).
Drop into a Django app (e.g., finance/models.py) when migrating from the
Express preview API to Python Django + Django REST Framework + MySQL.
"""
import uuid
from django.db import models
from django.conf import settings


class Category(models.Model):
    TYPE_CHOICES = [
        ("income", "Income"),
        ("expense", "Expense"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="categories")
    name = models.CharField(max_length=50)
    type = models.CharField(max_length=10, choices=TYPE_CHOICES)
    monthly_budget = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    is_default = models.BooleanField(default=False)

    class Meta:
        unique_together = ("user", "name", "type")
        ordering = ["type", "name"]


class Transaction(models.Model):
    TYPE_CHOICES = [
        ("income", "Income"),
        ("expense", "Expense"),
    ]
    PAYMENT_CHOICES = [
        ("UPI (GPay / PhonePe)", "UPI (GPay / PhonePe)"),
        ("Credit Card", "Credit Card"),
        ("Debit Card", "Debit Card"),
        ("Net Banking", "Net Banking"),
        ("Cash", "Cash"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="transactions")
    title = models.CharField(max_length=120)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    type = models.CharField(max_length=10, choices=TYPE_CHOICES)
    category = models.CharField(max_length=60)
    payment_method = models.CharField(max_length=32, choices=PAYMENT_CHOICES)
    date = models.DateField(db_index=True)
    merchant = models.CharField(max_length=100, blank=True, default="")
    notes = models.CharField(max_length=400, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-date", "-created_at"]


class Feedback(models.Model):
    """Only published=True entries are exposed publicly; unpublished entries are owner-only."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    author_name = models.CharField(max_length=80)
    author_role = models.CharField(max_length=80, blank=True, default="")
    city = models.CharField(max_length=60, blank=True, default="")
    rating = models.PositiveSmallIntegerField()
    message = models.TextField(max_length=1200)
    published = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

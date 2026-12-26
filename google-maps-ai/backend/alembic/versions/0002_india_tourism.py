"""Add India Tourism Explorer tables

Revision ID: 0002_india_tourism
Revises: 0001_initial
Create Date: 2026-12-17 18:30:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0002_india_tourism"
down_revision: Union[str, None] = "0001_initial"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "regions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("slug", sa.String(length=80), nullable=False, unique=True),
        sa.Column("name", sa.String(length=100), nullable=False, unique=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "states",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("region_id", sa.Integer(), sa.ForeignKey("regions.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("slug", sa.String(length=100), nullable=False, unique=True),
        sa.Column("name", sa.String(length=120), nullable=False, unique=True),
        sa.Column("capital", sa.String(length=120), nullable=False),
        sa.Column("intro", sa.Text(), nullable=False),
        sa.Column("highlights", sa.JSON(), nullable=False),
        sa.Column("major_cities", sa.JSON(), nullable=False),
        sa.Column("popular_attractions", sa.JSON(), nullable=False),
        sa.Column("languages", sa.JSON(), nullable=False),
        sa.Column("best_season", sa.String(length=200), nullable=False),
        sa.Column("tourism_website", sa.String(length=300), nullable=True),
        sa.Column("hero_image", sa.String(length=500), nullable=False),
        sa.Column("latitude", sa.Float(), nullable=False),
        sa.Column("longitude", sa.Float(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_states_slug", "states", ["slug"], unique=True)

    op.create_table(
        "union_territories",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("region_id", sa.Integer(), sa.ForeignKey("regions.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("slug", sa.String(length=100), nullable=False, unique=True),
        sa.Column("name", sa.String(length=140), nullable=False, unique=True),
        sa.Column("capital", sa.String(length=120), nullable=False),
        sa.Column("intro", sa.Text(), nullable=False),
        sa.Column("highlights", sa.JSON(), nullable=False),
        sa.Column("major_cities", sa.JSON(), nullable=False),
        sa.Column("popular_attractions", sa.JSON(), nullable=False),
        sa.Column("languages", sa.JSON(), nullable=False),
        sa.Column("best_season", sa.String(length=200), nullable=False),
        sa.Column("tourism_website", sa.String(length=300), nullable=True),
        sa.Column("hero_image", sa.String(length=500), nullable=False),
        sa.Column("latitude", sa.Float(), nullable=False),
        sa.Column("longitude", sa.Float(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_ut_slug", "union_territories", ["slug"], unique=True)

    op.create_table(
        "destination_categories",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("slug", sa.String(length=80), nullable=False, unique=True),
        sa.Column("name", sa.String(length=100), nullable=False, unique=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "destinations",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("slug", sa.String(length=160), nullable=False, unique=True),
        sa.Column("name", sa.String(length=180), nullable=False),
        sa.Column("division_type", sa.String(length=30), nullable=False),
        sa.Column("state_id", sa.Integer(), sa.ForeignKey("states.id", ondelete="CASCADE"), nullable=True),
        sa.Column("ut_id", sa.Integer(), sa.ForeignKey("union_territories.id", ondelete="CASCADE"), nullable=True),
        sa.Column("division_slug", sa.String(length=100), nullable=False),
        sa.Column("division_name", sa.String(length=140), nullable=False),
        sa.Column("region_name", sa.String(length=80), nullable=False),
        sa.Column("district", sa.String(length=120), nullable=False),
        sa.Column("category_id", sa.Integer(), sa.ForeignKey("destination_categories.id", ondelete="SET NULL"), nullable=True),
        sa.Column("category", sa.String(length=80), nullable=False),
        sa.Column("tags", sa.JSON(), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("latitude", sa.Float(), nullable=False),
        sa.Column("longitude", sa.Float(), nullable=False),
        sa.Column("featured_image", sa.String(length=500), nullable=False),
        sa.Column("best_season", sa.String(length=160), nullable=True),
        sa.Column("suggested_duration", sa.String(length=80), nullable=True),
        sa.Column("permit_info", sa.String(length=300), nullable=True),
        sa.Column("travel_tips", sa.Text(), nullable=True),
        sa.Column("is_family_friendly", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("is_adventure", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("budget_tier", sa.String(length=30), nullable=False, server_default="mid"),
        sa.Column("data_source", sa.String(length=40), nullable=False, server_default="curated_seed"),
        sa.Column("is_verified", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_destinations_slug", "destinations", ["slug"], unique=True)
    op.create_index("ix_destinations_div_cat", "destinations", ["division_slug", "category"])

    op.create_table(
        "destination_photos",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("destination_id", sa.Integer(), sa.ForeignKey("destinations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("url", sa.String(length=500), nullable=False),
        sa.Column("caption", sa.String(length=240), nullable=True),
        sa.Column("source", sa.String(length=60), nullable=False),
        sa.Column("order_index", sa.Integer(), nullable=False),
    )

    op.create_table(
        "destination_favorites",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("destination_id", sa.Integer(), sa.ForeignKey("destinations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("user_id", "destination_id", name="uq_user_destination_favorite"),
    )


def downgrade() -> None:
    op.drop_table("destination_favorites")
    op.drop_table("destination_photos")
    op.drop_table("destinations")
    op.drop_table("destination_categories")
    op.drop_table("union_territories")
    op.drop_table("states")
    op.drop_table("regions")

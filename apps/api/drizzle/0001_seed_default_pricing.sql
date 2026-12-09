INSERT INTO tariff_route (
	"id",
	"code",
	"origin_country",
	"destination_country",
	"destination_zone",
	"partner_name",
	"active"
)
VALUES (
	'route_fr_ga_solvia',
	'FR_GA_SOLVIA',
	'FR',
	'GA',
	'LIBREVILLE',
	'Solvia Service',
	true
)
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO tariff_rule (
	"id",
	"route_id",
	"parcel_category",
	"forwarder_cost_per_kg_eur_cents",
	"client_price_per_kg_eur_cents",
	"min_billable_weight_grams",
	"weight_step_grams",
	"high_value_threshold_eur_cents",
	"high_value_surcharge_bp"
)
SELECT
	default_rule.id,
	route.id,
	default_rule.parcel_category,
	default_rule.forwarder_cost_per_kg_eur_cents,
	default_rule.client_price_per_kg_eur_cents,
	1000,
	500,
	20000,
	1000
FROM tariff_route AS route
CROSS JOIN (
	VALUES
		('rule_fr_ga_standard', 'STANDARD', 1500, 1800),
		('rule_fr_ga_electrical', 'ELECTRICAL', 1800, 2200),
		('rule_fr_ga_bulky', 'BULKY', 1800, 2200),
		('rule_fr_ga_document', 'DOCUMENT', 3000, 3500)
) AS default_rule(id, parcel_category, forwarder_cost_per_kg_eur_cents, client_price_per_kg_eur_cents)
WHERE route.code = 'FR_GA_SOLVIA'
	AND NOT EXISTS (
		SELECT 1
		FROM tariff_rule
		WHERE tariff_rule.route_id = route.id
	)
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO commission_tier (
	"id",
	"min_amount_eur_cents",
	"max_amount_eur_cents",
	"rate_bp",
	"minimum_fee_eur_cents",
	"active"
)
SELECT
	default_tier.id,
	default_tier.min_amount_eur_cents,
	default_tier.max_amount_eur_cents,
	default_tier.rate_bp,
	500,
	true
FROM (
	VALUES
		('tier_lt_50', 0, 4999, 0),
		('tier_50_150', 5000, 15000, 800),
		('tier_150_300', 15001, 30000, 700),
		('tier_300_500', 30001, 50000, 600),
		('tier_gt_500', 50001, NULL, 500)
) AS default_tier(id, min_amount_eur_cents, max_amount_eur_cents, rate_bp)
WHERE NOT EXISTS (SELECT 1 FROM commission_tier)
ON CONFLICT DO NOTHING;

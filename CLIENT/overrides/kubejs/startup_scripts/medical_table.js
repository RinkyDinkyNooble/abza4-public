// priority: 10
// The medical system's numbers: regions and their afflictions, vaccines, the materials of medicines and vaccines
// (reagents, antigens and the parts of the chains), resting, the death penalty and the blood pack
global.ABZA_MEDICAL = {
    "regions": {
        "abza:tier1": 1,
        "abza:tier2": 2,
        "abza:tier3": 3,
        "abza:cinder": 5,
        "abza:eden": 6,
        "abza:umbra": 7,
        "abza:interloper": 8
    },
    "afflictions": {
        "1": {
            "effect": "abza:affliction_t1",
            "name": "Grave Fever",
            "region": "the Tier 1 region",
            "colour": 10212186
        },
        "2": {
            "effect": "abza:affliction_t2",
            "name": "Whispering Chill",
            "region": "the Tier 2 region",
            "colour": 7329512
        },
        "3": {
            "effect": "abza:affliction_t3",
            "name": "Brood Fever",
            "region": "the Tier 3 region",
            "colour": 14725184
        },
        "5": {
            "effect": "abza:affliction_t5",
            "name": "Ashen Gaze",
            "region": "the Tier 5 region",
            "colour": 14708778
        },
        "6": {
            "effect": "abza:affliction_t6",
            "name": "Flesh Hunger",
            "region": "the Tier 6 region",
            "colour": 5223306
        },
        "7": {
            "effect": "abza:affliction_t7",
            "name": "Umbral Blight",
            "region": "the Tier 7 region",
            "colour": 9417945
        },
        "8": {
            "effect": "abza:affliction_t8",
            "name": "Spore Lung",
            "region": "the Tier 8 region",
            "colour": 13649759
        }
    },
    "vaccines": {
        "abza:vaccine_t1": {
            "region": 1,
            "name": "Grave Fever Vaccine",
            "colour": 10212186
        },
        "abza:vaccine_t2": {
            "region": 2,
            "name": "Whispering Chill Vaccine",
            "colour": 7329512
        },
        "abza:vaccine_t3": {
            "region": 3,
            "name": "Brood Fever Vaccine",
            "colour": 14725184
        },
        "abza:vaccine_t5": {
            "region": 5,
            "name": "Ashen Gaze Vaccine",
            "colour": 14708778
        },
        "abza:vaccine_t6": {
            "region": 6,
            "name": "Flesh Hunger Vaccine",
            "colour": 5223306
        },
        "abza:vaccine_t7": {
            "region": 7,
            "name": "Umbral Blight Vaccine",
            "colour": 9417945
        },
        "abza:vaccine_t8": {
            "region": 8,
            "name": "Spore Lung Vaccine",
            "colour": 13649759
        }
    },
    "materials": {
        "abza:rendered_fat": "Rendered Fat",
        "abza:chitin_gel": "Chitin Gel",
        "abza:cryo_gel": "Cryo Gel",
        "abza:ocular_serum": "Ocular Serum",
        "abza:flesh_culture": "Flesh Culture",
        "abza:crimson_serum": "Crimson Serum",
        "abza:mycelial_extract": "Mycelial Extract",
        "abza:antigen_t1": "Grave Virus",
        "abza:antigen_t2": "Whisper Prion",
        "abza:antigen_t3": "Brood Larvae",
        "abza:antigen_t5": "eYe Virus",
        "abza:antigen_t6": "Flesh Virus",
        "abza:antigen_t7": "Phayriosis Parasite",
        "abza:antigen_t8": "Mycelium Spores",
        "abza:gland_pulp": "Gland Pulp",
        "abza:viral_concentrate": "Viral Concentrate",
        "abza:gelatin": "Gelatin",
        "abza:calcium_phosphate": "Calcium Phosphate",
        "abza:prion_concentrate": "Prion Concentrate",
        "abza:purified_prion": "Purified Prion",
        "abza:pressed_prion": "Pressed Prion",
        "abza:clarified_fat": "Clarified Fat",
        "abza:lipid_emulsion": "Lipid Emulsion",
        "abza:bone_grit": "Bone Grit",
        "abza:marrow_gelatin": "Marrow Gelatin",
        "abza:larval_crystal": "Larval Crystal",
        "abza:irradiated_larvae": "Irradiated Larvae",
        "abza:raw_chitosan": "Raw Chitosan",
        "abza:chitosan": "Chitosan",
        "abza:silk_fibre": "Silk Fibre",
        "abza:silk_fibroin": "Silk Fibroin",
        "abza:soul_crystal": "Soul Crystal",
        "abza:soul_shard": "Soul Shard",
        "abza:soul_clump": "Soul Clump",
        "abza:purified_serum": "Purified Serum",
        "abza:crystallin": "Crystallin",
        "abza:crude_myelin": "Crude Myelin",
        "abza:raw_myelin": "Raw Myelin",
        "abza:myelin": "Myelin",
        "abza:flesh_crystal": "Flesh Crystal",
        "abza:viral_culture": "Viral Culture",
        "abza:killed_culture": "Killed Culture",
        "abza:purified_culture": "Purified Culture",
        "abza:raw_albumin": "Raw Albumin",
        "abza:purified_albumin": "Purified Albumin",
        "abza:albumin": "Albumin",
        "abza:ground_stomach": "Ground Stomach",
        "abza:raw_mucin": "Raw Mucin",
        "abza:mucin": "Mucin",
        "abza:carapace_grit": "Carapace Grit",
        "abza:parasite_crystal": "Parasite Crystal",
        "abza:parasite_culture": "Parasite Culture",
        "abza:killed_parasite": "Killed Parasite",
        "abza:purified_parasite": "Purified Parasite",
        "abza:converted_pulp": "Converted Pulp",
        "abza:raw_globulin": "Raw Globulin",
        "abza:purified_globulin": "Purified Globulin",
        "abza:globulin": "Globulin",
        "abza:raw_endotoxin": "Raw Endotoxin",
        "abza:detoxified_endotoxin": "Detoxified Endotoxin",
        "abza:lipid_a": "Lipid A",
        "abza:cerebral_pulp": "Cerebral Pulp",
        "abza:spore_crystal": "Spore Crystal",
        "abza:spore_culture": "Spore Culture",
        "abza:killed_spores": "Killed Spores",
        "abza:purified_spores": "Purified Spores",
        "abza:concentrated_spores": "Concentrated Spores",
        "abza:fibre_pulp": "Fibre Pulp",
        "abza:raw_glucan": "Raw Glucan",
        "abza:treated_glucan": "Treated Glucan",
        "abza:purified_glucan": "Purified Glucan",
        "abza:glucan_gel": "Glucan Gel",
        "abza:beta_glucan": "Beta-Glucan",
        "abza:ground_tumor": "Ground Tumor",
        "abza:raw_trehalose": "Raw Trehalose",
        "abza:purified_trehalose": "Purified Trehalose",
        "abza:trehalose": "Trehalose"
    },
    "rest": {
        "interval": 80,
        "food": 18,
        "share": 0.02,
        "exhaustion": 2.4
    },
    "death": {
        "share": 0.05,
        "minimum": 1,
        "floor": 0.5,
        "restore": 0.1,
        "heal": 0.25
    },
    "bloodPack": "abza:blood_pack"
}

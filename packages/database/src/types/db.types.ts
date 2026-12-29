
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "adresses_livraison": {
                  Row: {
                    "adresse_complete": string,"created_at": string,"id": string,"latitude": number | null,"longitude": number | null,"profile_id": string,"type_lieu": Database["public"]['Enums']["type_emplacement"],"url_google_maps": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "adresse_complete": string,"created_at"?: string,"id"?: string,"latitude"?: number | null,"longitude"?: number | null,"profile_id": string,"type_lieu"?: Database["public"]['Enums']["type_emplacement"],"url_google_maps"?: string | null
                  }
                  Update: {
                    "adresse_complete"?: string,"created_at"?: string,"id"?: string,"latitude"?: number | null,"longitude"?: number | null,"profile_id"?: string,"type_lieu"?: Database["public"]['Enums']["type_emplacement"],"url_google_maps"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "adresses_livraison_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"codes_livraison": {
                  Row: {
                    "code_hash": string,"created_at": string,"envoye_au_livreur_at": string | null,"expires_at": string,"order_id": string,"tentatives": number,"used_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "code_hash": string,"created_at"?: string,"envoye_au_livreur_at"?: string | null,"expires_at": string,"order_id": string,"tentatives"?: number,"used_at"?: string | null
                  }
                  Update: {
                    "code_hash"?: string,"created_at"?: string,"envoye_au_livreur_at"?: string | null,"expires_at"?: string,"order_id"?: string,"tentatives"?: number,"used_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "codes_livraison_order_id_fkey"
      columns: ["order_id"]
isOneToOne: true
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"conditionnements": {
                  Row: {
                    "actif": boolean,"created_at": string,"id": string,"libelle": string,"prix": number,"produit_id": string,"quantite_base": number,"tarif": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actif"?: boolean,"created_at"?: string,"id"?: string,"libelle": string,"prix": number,"produit_id": string,"quantite_base": number,"tarif": string
                  }
                  Update: {
                    "actif"?: boolean,"created_at"?: string,"id"?: string,"libelle"?: string,"prix"?: number,"produit_id"?: string,"quantite_base"?: number,"tarif"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "conditionnements_produit_id_fkey"
      columns: ["produit_id"]
isOneToOne: false
      referencedRelation: "produits"
      referencedColumns: ["id"]
    }
                  ]
                },"demandes_code": {
                  Row: {
                    "demande_at": string,"demande_par": string,"id": string,"order_id": string,"traitee_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "demande_at"?: string,"demande_par": string,"id"?: string,"order_id": string,"traitee_at"?: string | null
                  }
                  Update: {
                    "demande_at"?: string,"demande_par"?: string,"id"?: string,"order_id"?: string,"traitee_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "demandes_code_demande_par_fkey"
      columns: ["demande_par"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "demandes_code_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"demandes_modification_gros": {
                  Row: {
                    "code_expire_at": string | null,"code_hash": string | null,"created_at": string,"echeance_documents": string | null,"id": string,"motif_refus": string | null,"nouvelles_valeurs": NonNullable<Json>,"profile_id": string,"statut": Database["public"]['Enums']["statut_modification_gros"],"tentatives_code": number,"traitee_par": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code_expire_at"?: string | null,"code_hash"?: string | null,"created_at"?: string,"echeance_documents"?: string | null,"id"?: string,"motif_refus"?: string | null,"nouvelles_valeurs"?: NonNullable<Json>,"profile_id": string,"statut"?: Database["public"]['Enums']["statut_modification_gros"],"tentatives_code"?: number,"traitee_par"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "code_expire_at"?: string | null,"code_hash"?: string | null,"created_at"?: string,"echeance_documents"?: string | null,"id"?: string,"motif_refus"?: string | null,"nouvelles_valeurs"?: NonNullable<Json>,"profile_id"?: string,"statut"?: Database["public"]['Enums']["statut_modification_gros"],"tentatives_code"?: number,"traitee_par"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "demandes_modification_gros_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "demandes_modification_gros_traitee_par_fkey"
      columns: ["traitee_par"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"demandes_modification_gros_documents": {
                  Row: {
                    "chemin_stockage": string,"created_at": string,"demande_id": string,"id": string,"nom_fichier": string
                  }
                  ComputedFields: never
                  Insert: {
                    "chemin_stockage": string,"created_at"?: string,"demande_id": string,"id"?: string,"nom_fichier": string
                  }
                  Update: {
                    "chemin_stockage"?: string,"created_at"?: string,"demande_id"?: string,"id"?: string,"nom_fichier"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "demandes_modification_gros_documents_demande_id_fkey"
      columns: ["demande_id"]
isOneToOne: false
      referencedRelation: "demandes_modification_gros"
      referencedColumns: ["id"]
    }
                  ]
                },"demandes_modification_produit": {
                  Row: {
                    "commentaire_admin": string | null,"created_at": string,"demande_par": string | null,"droit_expire_at": string | null,"id": string,"motif": string,"prix_actuel": number,"prix_approuve": number | null,"prix_suggere": number | null,"produit_id": string,"statut": string,"stock_actuel": number,"stock_approuve": number | null,"stock_suggere": number | null,"traitee_at": string | null,"traitee_par": string | null,"utilisee_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "commentaire_admin"?: string | null,"created_at"?: string,"demande_par"?: string | null,"droit_expire_at"?: string | null,"id"?: string,"motif": string,"prix_actuel": number,"prix_approuve"?: number | null,"prix_suggere"?: number | null,"produit_id": string,"statut"?: string,"stock_actuel": number,"stock_approuve"?: number | null,"stock_suggere"?: number | null,"traitee_at"?: string | null,"traitee_par"?: string | null,"utilisee_at"?: string | null
                  }
                  Update: {
                    "commentaire_admin"?: string | null,"created_at"?: string,"demande_par"?: string | null,"droit_expire_at"?: string | null,"id"?: string,"motif"?: string,"prix_actuel"?: number,"prix_approuve"?: number | null,"prix_suggere"?: number | null,"produit_id"?: string,"statut"?: string,"stock_actuel"?: number,"stock_approuve"?: number | null,"stock_suggere"?: number | null,"traitee_at"?: string | null,"traitee_par"?: string | null,"utilisee_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "demandes_modification_produit_demande_par_fkey"
      columns: ["demande_par"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "demandes_modification_produit_produit_id_fkey"
      columns: ["produit_id"]
isOneToOne: false
      referencedRelation: "produits"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "demandes_modification_produit_traitee_par_fkey"
      columns: ["traitee_par"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"demandes_pro": {
                  Row: {
                    "activite": string,"adresse": string,"anomalies": string | null,"created_at": string,"documents_recus_at": string | null,"echeance_documents": string,"email": string,"id": string,"motif_refus": string | null,"nif": string,"nis": string,"nom_contact": string,"num_rc": string,"profile_id": string | null,"raison_sociale": string,"reference": string,"rib": string,"statut": string,"telephone": string,"traitee_at": string | null,"traitee_par": string | null,"wilaya": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activite": string,"adresse": string,"anomalies"?: string | null,"created_at"?: string,"documents_recus_at"?: string | null,"echeance_documents": string,"email": string,"id"?: string,"motif_refus"?: string | null,"nif": string,"nis": string,"nom_contact": string,"num_rc": string,"profile_id"?: string | null,"raison_sociale": string,"reference": string,"rib": string,"statut"?: string,"telephone": string,"traitee_at"?: string | null,"traitee_par"?: string | null,"wilaya": string
                  }
                  Update: {
                    "activite"?: string,"adresse"?: string,"anomalies"?: string | null,"created_at"?: string,"documents_recus_at"?: string | null,"echeance_documents"?: string,"email"?: string,"id"?: string,"motif_refus"?: string | null,"nif"?: string,"nis"?: string,"nom_contact"?: string,"num_rc"?: string,"profile_id"?: string | null,"raison_sociale"?: string,"reference"?: string,"rib"?: string,"statut"?: string,"telephone"?: string,"traitee_at"?: string | null,"traitee_par"?: string | null,"wilaya"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "demandes_pro_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "demandes_pro_traitee_par_fkey"
      columns: ["traitee_par"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"favoris": {
                  Row: {
                    "created_at": string,"produit_id": string,"profile_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"produit_id": string,"profile_id": string
                  }
                  Update: {
                    "created_at"?: string,"produit_id"?: string,"profile_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "favoris_produit_id_fkey"
      columns: ["produit_id"]
isOneToOne: false
      referencedRelation: "produits"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "favoris_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"feedbacks": {
                  Row: {
                    "categorie": string,"created_at": string,"from_profile_id": string,"id": string,"message": string,"reponse": string | null,"reponse_at": string | null,"reponse_lue_at": string | null,"reponse_par": string | null,"status": string,"subject": string
                  }
                  ComputedFields: never
                  Insert: {
                    "categorie"?: string,"created_at"?: string,"from_profile_id": string,"id"?: string,"message": string,"reponse"?: string | null,"reponse_at"?: string | null,"reponse_lue_at"?: string | null,"reponse_par"?: string | null,"status"?: string,"subject": string
                  }
                  Update: {
                    "categorie"?: string,"created_at"?: string,"from_profile_id"?: string,"id"?: string,"message"?: string,"reponse"?: string | null,"reponse_at"?: string | null,"reponse_lue_at"?: string | null,"reponse_par"?: string | null,"status"?: string,"subject"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "feedbacks_from_profile_id_fkey"
      columns: ["from_profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "feedbacks_reponse_par_fkey"
      columns: ["reponse_par"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"identifiants_gros": {
                  Row: {
                    "activite": string,"adresse": string,"approuve_at": string,"approuve_par": string | null,"demande_id": string | null,"nif": string,"nis": string,"num_rc": string,"profile_id": string,"raison_sociale": string,"rib": string,"wilaya": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activite": string,"adresse": string,"approuve_at"?: string,"approuve_par"?: string | null,"demande_id"?: string | null,"nif": string,"nis": string,"num_rc": string,"profile_id": string,"raison_sociale": string,"rib": string,"wilaya": string
                  }
                  Update: {
                    "activite"?: string,"adresse"?: string,"approuve_at"?: string,"approuve_par"?: string | null,"demande_id"?: string | null,"nif"?: string,"nis"?: string,"num_rc"?: string,"profile_id"?: string,"raison_sociale"?: string,"rib"?: string,"wilaya"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "identifiants_gros_approuve_par_fkey"
      columns: ["approuve_par"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "identifiants_gros_demande_id_fkey"
      columns: ["demande_id"]
isOneToOne: false
      referencedRelation: "demandes_pro"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "identifiants_gros_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"livraisons_historique": {
                  Row: {
                    "at": string,"auteur": string | null,"detail": string | null,"evenement": string,"id": string,"livreur_id": string | null,"order_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "at"?: string,"auteur"?: string | null,"detail"?: string | null,"evenement": string,"id"?: string,"livreur_id"?: string | null,"order_id": string
                  }
                  Update: {
                    "at"?: string,"auteur"?: string | null,"detail"?: string | null,"evenement"?: string,"id"?: string,"livreur_id"?: string | null,"order_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "livraisons_historique_auteur_fkey"
      columns: ["auteur"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "livraisons_historique_livreur_id_fkey"
      columns: ["livreur_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "livraisons_historique_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "corps": string | null,"created_at": string,"destinataire_id": string,"id": string,"lien": string | null,"lu_at": string | null,"titre": string,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "corps"?: string | null,"created_at"?: string,"destinataire_id": string,"id"?: string,"lien"?: string | null,"lu_at"?: string | null,"titre": string,"type": string
                  }
                  Update: {
                    "corps"?: string | null,"created_at"?: string,"destinataire_id"?: string,"id"?: string,"lien"?: string | null,"lu_at"?: string | null,"titre"?: string,"type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_destinataire_id_fkey"
      columns: ["destinataire_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"order_items": {
                  Row: {
                    "id": string,"order_id": string,"prix_facture": number,"prix_ht": number | null,"produit_id": string | null,"quantite": number,"quantite_stock": number | null,"tva_taux": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"order_id": string,"prix_facture": number,"prix_ht"?: number | null,"produit_id"?: string | null,"quantite": number,"quantite_stock"?: number | null,"tva_taux"?: number | null
                  }
                  Update: {
                    "id"?: string,"order_id"?: string,"prix_facture"?: number,"prix_ht"?: number | null,"produit_id"?: string | null,"quantite"?: number,"quantite_stock"?: number | null,"tva_taux"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_items_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_produit_id_fkey"
      columns: ["produit_id"]
isOneToOne: false
      referencedRelation: "produits"
      referencedColumns: ["id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "acceptee_at": string | null,"adresse_liv_id": string | null,"canal": string,"client_id": string | null,"code_envoye_at": string | null,"code_recu_at": string | null,"created_at": string,"demarree_at": string | null,"designe_at": string | null,"encaissement_at": string | null,"encaissement_livreur_id": string | null,"encaissement_montant": number | null,"encaissement_par": string | null,"expediee_at": string | null,"id": string,"livreur_id": string | null,"montant_declare": number | null,"montant_declare_at": string | null,"remise": number,"remise_at": string | null,"sous_total_ht": number | null,"statut": Database["public"]['Enums']["statut_commande"],"terminee_at": string | null,"total": number,"tva_montant": number | null,"tva_taux": number | null,"vente_confirmee_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "acceptee_at"?: string | null,"adresse_liv_id"?: string | null,"canal"?: string,"client_id"?: string | null,"code_envoye_at"?: string | null,"code_recu_at"?: string | null,"created_at"?: string,"demarree_at"?: string | null,"designe_at"?: string | null,"encaissement_at"?: string | null,"encaissement_livreur_id"?: string | null,"encaissement_montant"?: number | null,"encaissement_par"?: string | null,"expediee_at"?: string | null,"id"?: string,"livreur_id"?: string | null,"montant_declare"?: number | null,"montant_declare_at"?: string | null,"remise"?: number,"remise_at"?: string | null,"sous_total_ht"?: number | null,"statut"?: Database["public"]['Enums']["statut_commande"],"terminee_at"?: string | null,"total"?: number,"tva_montant"?: number | null,"tva_taux"?: number | null,"vente_confirmee_at"?: string | null
                  }
                  Update: {
                    "acceptee_at"?: string | null,"adresse_liv_id"?: string | null,"canal"?: string,"client_id"?: string | null,"code_envoye_at"?: string | null,"code_recu_at"?: string | null,"created_at"?: string,"demarree_at"?: string | null,"designe_at"?: string | null,"encaissement_at"?: string | null,"encaissement_livreur_id"?: string | null,"encaissement_montant"?: number | null,"encaissement_par"?: string | null,"expediee_at"?: string | null,"id"?: string,"livreur_id"?: string | null,"montant_declare"?: number | null,"montant_declare_at"?: string | null,"remise"?: number,"remise_at"?: string | null,"sous_total_ht"?: number | null,"statut"?: Database["public"]['Enums']["statut_commande"],"terminee_at"?: string | null,"total"?: number,"tva_montant"?: number | null,"tva_taux"?: number | null,"vente_confirmee_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_adresse_liv_id_fkey"
      columns: ["adresse_liv_id"]
isOneToOne: false
      referencedRelation: "adresses_livraison"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_encaissement_livreur_id_fkey"
      columns: ["encaissement_livreur_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_encaissement_par_fkey"
      columns: ["encaissement_par"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_livreur_id_fkey"
      columns: ["livreur_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"parametres_site": {
                  Row: {
                    "cle": string,"libelle": string,"updated_at": string,"updated_by": string | null,"valeur": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "cle": string,"libelle": string,"updated_at"?: string,"updated_by"?: string | null,"valeur": NonNullable<Json>
                  }
                  Update: {
                    "cle"?: string,"libelle"?: string,"updated_at"?: string,"updated_by"?: string | null,"valeur"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "parametres_site_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"produits": {
                  Row: {
                    "created_at": string,"description": string | null,"family": string | null,"id": string,"image_url": string | null,"is_best_seller": boolean,"is_featured": boolean,"nom": string,"origin": string | null,"poids_unitaire": number | null,"prix_unitaire": number,"region": string | null,"sku": string | null,"slug": string | null,"stock": number,"unite_base": string,"weight": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"family"?: string | null,"id"?: string,"image_url"?: string | null,"is_best_seller"?: boolean,"is_featured"?: boolean,"nom": string,"origin"?: string | null,"poids_unitaire"?: number | null,"prix_unitaire": number,"region"?: string | null,"sku"?: string | null,"slug"?: string | null,"stock"?: number,"unite_base"?: string,"weight"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"family"?: string | null,"id"?: string,"image_url"?: string | null,"is_best_seller"?: boolean,"is_featured"?: boolean,"nom"?: string,"origin"?: string | null,"poids_unitaire"?: number | null,"prix_unitaire"?: number,"region"?: string | null,"sku"?: string | null,"slug"?: string | null,"stock"?: number,"unite_base"?: string,"weight"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "code_livreur": string | null,"created_at": string,"date_naissance": string | null,"email": string | null,"id": string,"nom": string,"peut_generer_promo": boolean,"prenom": string,"role": Database["public"]['Enums']["type_role"],"status": Database["public"]['Enums']["statut_profil"],"telephone": string | null,"type_tarif": string,"whatsapp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "code_livreur"?: string | null,"created_at"?: string,"date_naissance"?: string | null,"email"?: string | null,"id": string,"nom": string,"peut_generer_promo"?: boolean,"prenom": string,"role"?: Database["public"]['Enums']["type_role"],"status"?: Database["public"]['Enums']["statut_profil"],"telephone"?: string | null,"type_tarif"?: string,"whatsapp"?: string | null
                  }
                  Update: {
                    "code_livreur"?: string | null,"created_at"?: string,"date_naissance"?: string | null,"email"?: string | null,"id"?: string,"nom"?: string,"peut_generer_promo"?: boolean,"prenom"?: string,"role"?: Database["public"]['Enums']["type_role"],"status"?: Database["public"]['Enums']["statut_profil"],"telephone"?: string | null,"type_tarif"?: string,"whatsapp"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"promo_codes": {
                  Row: {
                    "code": string,"created_at": string,"expires_at": string,"id": string,"order_id": string | null,"pourcentage": number,"profile_id": string,"used_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"expires_at": string,"id"?: string,"order_id"?: string | null,"pourcentage": number,"profile_id": string,"used_at"?: string | null
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"expires_at"?: string,"id"?: string,"order_id"?: string | null,"pourcentage"?: number,"profile_id"?: string,"used_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "promo_codes_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "promo_codes_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"rates": {
                  Row: {
                    "client_id": string,"commentaire": string | null,"created_at": string,"id": string,"note": number,"produit_id": string,"publie": boolean,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id": string,"commentaire"?: string | null,"created_at"?: string,"id"?: string,"note": number,"produit_id": string,"publie"?: boolean,"updated_at"?: string
                  }
                  Update: {
                    "client_id"?: string,"commentaire"?: string | null,"created_at"?: string,"id"?: string,"note"?: number,"produit_id"?: string,"publie"?: boolean,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "rates_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "rates_produit_id_fkey"
      columns: ["produit_id"]
isOneToOne: false
      referencedRelation: "produits"
      referencedColumns: ["id"]
    }
                  ]
                },"retours": {
                  Row: {
                    "decide_at": string | null,"decide_par": string | null,"demande_at": string,"demande_par": string | null,"id": string,"montant_rembourse": number | null,"motif": string,"order_id": string,"reference_paiement": string | null,"rembourse_at": string | null,"statut": string,"stock_remis": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "decide_at"?: string | null,"decide_par"?: string | null,"demande_at"?: string,"demande_par"?: string | null,"id"?: string,"montant_rembourse"?: number | null,"motif": string,"order_id": string,"reference_paiement"?: string | null,"rembourse_at"?: string | null,"statut"?: string,"stock_remis"?: boolean
                  }
                  Update: {
                    "decide_at"?: string | null,"decide_par"?: string | null,"demande_at"?: string,"demande_par"?: string | null,"id"?: string,"montant_rembourse"?: number | null,"motif"?: string,"order_id"?: string,"reference_paiement"?: string | null,"rembourse_at"?: string | null,"statut"?: string,"stock_remis"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "retours_decide_par_fkey"
      columns: ["decide_par"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "retours_demande_par_fkey"
      columns: ["demande_par"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "retours_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"stocks": {
                  Row: {
                    "id": string,"mis_a_jour_le": string,"produit_id": string,"quantite": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"mis_a_jour_le"?: string,"produit_id": string,"quantite"?: number
                  }
                  Update: {
                    "id"?: string,"mis_a_jour_le"?: string,"produit_id"?: string,"quantite"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "stocks_produit_id_fkey"
      columns: ["produit_id"]
isOneToOne: true
      referencedRelation: "produits"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "avis_publics": {
                  Row: {
                    "auteur": string | null,"commentaire": string | null,"created_at": string,"id": string,"note": number,"produit_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "rates_produit_id_fkey"
      columns: ["produit_id"]
isOneToOne: false
      referencedRelation: "produits"
      referencedColumns: ["id"]
    }
                  ]
                },"produits_notes": {
                  Row: {
                    "n1": number | null,"n2": number | null,"n3": number | null,"n4": number | null,"n5": number | null,"nb_avis": number | null,"note_moyenne": number | null,"produit_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "rates_produit_id_fkey"
      columns: ["produit_id"]
isOneToOne: false
      referencedRelation: "produits"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "a_achete_produit":
{ Args: { "p_produit_id": string }; Returns: boolean
                           },
"accepter_livraison":
{ Args: { "p_order": string }; Returns: undefined
                           },
"annuler_modification_produit":
{ Args: { "p_demande": string }; Returns: undefined
                           },
"appliquer_modification_produit":
{ Args: { "p_demande": string }; Returns: undefined
                           },
"appliquer_tva_commande":
{ Args: { "p_order": string }; Returns: undefined
                           },
"approuver_demande_pro":
{ Args: { "p_demande": string,"p_profile": string }; Returns: undefined
                           },
"approuver_modification_gros":
{ Args: { "p_demande": string }; Returns: undefined
                           },
"changer_statut_modification":
{ Args: { "p_demande": string,"p_nouveau": Database["public"]['Enums']["statut_modification_gros"] }; Returns: undefined
                           },
"classement_favoris":
{ Args: { "p_limit"?: number }; Returns: {
              "family": string,"image_url": string,"nb_favoris": number,"nom": string,"produit_id": string,"stock": number
            }[]
                           },
"commandes_a_relancer":
{ Args: Record<PropertyKey, never>; Returns: {
              "client_email": string,"client_nom": string,"client_prenom": string,"client_telephone": string,"client_whatsapp": string,"code_expire_at": string,"expediee_depuis": string,"order_id": string,"total": number
            }[]
                           },
"commandes_eligibles_retour":
{ Args: Record<PropertyKey, never>; Returns: {
              "client_nom": string,"client_prenom": string,"commande_id": string,"confirmee_le": string,"jours_restants": number,"total_commande": number
            }[]
                           },
"comptes_avec_demande_pro_ouverte":
{ Args: Record<PropertyKey, never>; Returns: {
              "profile_id": string
            }[]
                           },
"confirmer_livraison":
{ Args: { "p_code": string,"p_order": string }; Returns: Json
                           },
"confirmer_vente":
{ Args: { "p_order": string }; Returns: undefined
                           },
"contact_client_commande":
{ Args: { "p_order": string }; Returns: {
              "email": string,"nom": string,"prenom": string,"telephone": string,"whatsapp": string
            }[]
                           },
"create_order":
{ Args: { "p_adresse": string,"p_items": Json,"p_promo"?: string,"p_type_lieu": Database["public"]['Enums']["type_emplacement"],"p_url": string }; Returns: string
                           },
"decider_modification_produit":
{ Args: { "p_approuver": boolean,"p_commentaire": string,"p_demande": string,"p_prix": number,"p_stock": number }; Returns: undefined
                           },
"decider_retour":
{ Args: { "p_accepte": boolean,"p_retour": string }; Returns: undefined
                           },
"declarer_remise":
{ Args: { "p_montant": number,"p_order": string }; Returns: undefined
                           },
"definir_type_tarif":
{ Args: { "p_client": string,"p_type": string }; Returns: undefined
                           },
"demander_correction":
{ Args: { "p_anomalies": string,"p_demande": string }; Returns: undefined
                           },
"demander_nouveau_code":
{ Args: { "p_order": string }; Returns: Json
                           },
"demander_retour":
{ Args: { "p_motif": string,"p_order": string }; Returns: string
                           },
"demarrer_livraison":
{ Args: { "p_order": string }; Returns: undefined
                           },
"designer_livreur":
{ Args: { "p_livreur": string,"p_order": string }; Returns: string
                           },
"envoyer_feedback_client":
{ Args: { "p_message": string,"p_sujet": string }; Returns: string
                           },
"est_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"est_livreur":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"est_staff":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"etat_code_livraison":
{ Args: { "p_order": string }; Returns: {
              "envoye_at": string,"existe": boolean,"expires_at": string
            }[]
                           },
"exiger_compte_approuve":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"expirer_demandes_modification_gros":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"expirer_demandes_modification_produit":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"expirer_demandes_pro":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"generer_code_livraison":
{ Args: { "p_order": string }; Returns: string
                           },
"generer_code_livreur":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"generer_code_modification":
{ Args: { "p_demande": string }; Returns: string
                           },
"generer_codes_promo":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"historique_livreur":
{ Args: { "p_periode"?: string,"p_ref"?: string }; Returns: {
              "montant_total": number,"nb_confirmees": number,"nb_livraisons": number,"nb_refusees": number,"periode_debut": string
            }[]
                           },
"is_admin_or_livreur":
{ Args: { "allowed_roles": (string)[] }; Returns: boolean
                           },
"journaliser_livraison":
{ Args: { "p_detail"?: string,"p_evenement": string,"p_livreur": string,"p_order": string }; Returns: undefined
                           },
"liste_clients":
{ Args: Record<PropertyKey, never>; Returns: {
              "chiffre_affaires": number,"created_at": string,"email": string,"id": string,"nb_commandes": number,"nom": string,"prenom": string,"status": string,"telephone": string,"whatsapp": string
            }[]
                           },
"liste_feedbacks":
{ Args: Record<PropertyKey, never>; Returns: {
              "auteur_email": string,"auteur_nom": string,"auteur_prenom": string,"categorie": string,"created_at": string,"id": string,"message": string,"reponse": string,"reponse_at": string,"reponse_lue_at": string,"status": string,"subject": string
            }[]
                           },
"liste_livreurs":
{ Args: Record<PropertyKey, never>; Returns: {
              "code_livreur": string,"id": string,"nom": string,"prenom": string,"telephone": string
            }[]
                           },
"livreur_peut_voir_adresse":
{ Args: { "p_addr": string }; Returns: boolean
                           },
"marquer_code_envoye":
{ Args: { "p_order": string }; Returns: undefined
                           },
"marquer_documents_recus":
{ Args: { "p_demande": string }; Returns: undefined
                           },
"marquer_feedback_lu":
{ Args: { "p_id": string }; Returns: undefined
                           },
"marquer_notification_lue":
{ Args: { "p_id": string }; Returns: undefined
                           },
"marquer_reponse_lue":
{ Args: { "p_id": string }; Returns: undefined
                           },
"marquer_toutes_notifications_lues":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"meilleures_ventes":
{ Args: { "p_limit"?: number,"p_periode"?: string,"p_ref"?: string }; Returns: {
              "chiffre_affaires": number,"family": string,"image_url": string,"nb_commandes": number,"nom": string,"produit_id": string,"quantite_vendue": number
            }[]
                           },
"modifier_parametres":
{ Args: { "p_valeurs": Json }; Returns: undefined
                           },
"mon_role":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"mon_statut":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"mon_type_tarif":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"nouveau_code_livraison":
{ Args: { "p_order": string }; Returns: string
                           },
"offres_pour_moi":
{ Args: { "p_produit": string }; Returns: {
              "id": string,"libelle": string,"prix": number,"quantite_base": number
            }[]
                           },
"paliers_promo":
{ Args: Record<PropertyKey, never>; Returns: {
              "montant": number,"pourcentage": number
            }[]
                           },
"panier_tarif":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"peut_generer_promo":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"purger_donnees_demande":
{ Args: { "p_demande": string }; Returns: undefined
                           },
"reassigner_livreur":
{ Args: { "p_motif": string,"p_nouveau": string,"p_order": string }; Returns: string
                           },
"refuser_demande":
{ Args: { "p_demande": string,"p_motif": string }; Returns: undefined
                           },
"refuser_livraison":
{ Args: { "p_motif": string,"p_order": string }; Returns: undefined
                           },
"refuser_modification_gros":
{ Args: { "p_demande": string,"p_motif": string }; Returns: undefined
                           },
"reglages_pro":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"rembourser_retour":
{ Args: { "p_montant": number,"p_reference": string,"p_retour": string,"p_stock_remis": boolean }; Returns: undefined
                           },
"remise_palier":
{ Args: { "p_sous_total": number }; Returns: number
                           },
"repondre_feedback":
{ Args: { "p_id": string,"p_reponse": string }; Returns: undefined
                           },
"saisir_code_modification":
{ Args: { "p_code": string,"p_demande": string }; Returns: Json
                           },
"soumettre_demande_pro":
{ Args: { "p_donnees": Json }; Returns: string
                           },
"soumettre_modification_gros":
{ Args: { "p_valeurs": Json }; Returns: string
                           },
"soumettre_modification_produit":
{ Args: { "p_motif": string,"p_prix": number,"p_produit": string,"p_stock": number }; Returns: string
                           },
"tableau_de_bord":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"valider_code_reception":
{ Args: { "p_code": string,"p_order": string }; Returns: Json
                           },
"ventes_par_jour":
{ Args: { "p_mois"?: string }; Returns: {
              "chiffre_affaires": number,"jour": string,"nb_commandes": number
            }[]
                           }
          }
          Enums: {
            "statut_commande": "en_attente"|"payée"|"expédiée"|"livrée"|"annulée"|"confirmée"|"remboursée"|"terminée","statut_modification_gros": "envoyee"|"recue"|"documents_demandes"|"documents_envoyes"|"documents_verifies"|"code_envoye"|"code_saisi"|"donnees_confirmees"|"approuvee"|"refusee"|"expiree","statut_profil": "pending"|"approved"|"blocked","type_emplacement": "maison"|"magasin"|"depot","type_role": "client"|"admin"|"livreur"|"manager","user_role": "client"|"admin"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "statut_commande": ["en_attente", "payée", "expédiée", "livrée", "annulée", "confirmée", "remboursée", "terminée"],"statut_modification_gros": ["envoyee", "recue", "documents_demandes", "documents_envoyes", "documents_verifies", "code_envoye", "code_saisi", "donnees_confirmees", "approuvee", "refusee", "expiree"],"statut_profil": ["pending", "approved", "blocked"],"type_emplacement": ["maison", "magasin", "depot"],"type_role": ["client", "admin", "livreur", "manager"],"user_role": ["client", "admin"]
          }
        }
} as const

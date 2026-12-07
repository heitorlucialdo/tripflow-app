-- O app escuta cada tabela filtrando por trip_id. Por padrão, o evento de DELETE
-- só leva o id da linha, não passa no filtro e o item apagado continua na tela do grupo.
-- Mesmo ajuste que a 016 fez em photos.
ALTER TABLE expenses        REPLICA IDENTITY FULL;
ALTER TABLE settlements     REPLICA IDENTITY FULL;
ALTER TABLE itinerary_items REPLICA IDENTITY FULL;
ALTER TABLE budget_items    REPLICA IDENTITY FULL;

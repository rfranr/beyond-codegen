package body Admission with SPARK_Mode is
   procedure Admit (Used : in out Count; Capacity : Count;
                    Quantity : Count; Accepted : out Boolean) is
   begin
      if Quantity <= Capacity - Used then
         Used := Used + Quantity;
         Accepted := True;
      else
         Accepted := False;
      end if;
   end Admit;
end Admission;

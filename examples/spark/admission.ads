package Admission with SPARK_Mode is
   subtype Count is Integer range 0 .. 1_000_000;
   procedure Admit (Used : in out Count; Capacity : Count;
                    Quantity : Count; Accepted : out Boolean)
   with Pre => Used <= Capacity and Quantity > 0,
        Post => Used >= Used'Old and Used <= Capacity
          and Accepted = (Quantity <= Capacity - Used'Old)
          and Used = (if Accepted then Used'Old + Quantity else Used'Old);
end Admission;
